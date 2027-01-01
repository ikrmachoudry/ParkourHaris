// Parkour Haris - main: renderer, menus, lobby, race session, HUD, input, networking glue.
import { initCrashLog, crashEv } from './crashlog.js';
import { PhoneHud, fmtMatch } from './gtaphone.js';
import './keybinds.js';   // v632: rebindable keys (capture-phase layer in front of the game's key handlers)
import { FireSmokeFX } from './fire.js';
import { potatoize } from './potato.js';
import { packSupported, packDone, packInfo, downloadPack, packQuietUpdate, packHas, askPersist } from './offlinepack.js';
import { loadScreen } from './loading.js';
import { startHall, closeHall } from './prehall.js';   // v759: the pre-match hall
let hallS = null;   // v759: the hall state (declared first: voiceMates() reads it)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVEL_META, CHARACTERS, SKINS, MAX_PLAYERS } from './levelmeta.js';
const GESTURES = ['relaxed', 'pocket', 'thumbs', 'phone'];
/* v703: lobby DANCE and SAD buttons: they play Haris's Mixamo clips (the victory-page dances, the defeat-page sad moves); the clip file loads on the first use */
const EMOTE_DUR = { dance0: 10, dance1: 10, dance2: 10, dance3: 10, dance4: 8, sad0: 6.3, sad1: 4.8, sad3: 4.2 };
const emoteLen = (g) => EMOTE_DUR[g] || 4;
const emoteClip = (g) => (/^dance/.test(g) ? loadDance() : /^sad/.test(g) ? loadSad() : Promise.resolve());
const emotePick = (g) => (g === 'dance' ? 'dance' + Math.floor(Math.random() * 5) : g === 'sad' ? ['sad0', 'sad1', 'sad3'][Math.floor(Math.random() * 3)] : g);
import { buildLevel, buildEmptyLevel } from './levels.js';
import { newBody, stepBody, knock, respawn } from './physics.js';
import { P } from './world.js';
import { Character, makeNameTag } from './characters.js';
import { HeroActor } from './actor.js';
import { AMMO_OF as CMB_AMMO_OF, AMMO_CAL as CMB_AMMO_CAL, botCount as cmbBotCount, layout as cmbLayout, CMB, TW, BRIDGE, onDeck as cmbOnDeck, vaultSpot, cmbH as cmbHt, setShutter, hitsSolid as cmbHitsSolid, bulletK, underRoof, surfaceAt as cmbSurface } from './combat.js';
const CAMK = new Set(['wall', 'roof', 'floor', 'cliff', 'ruin', 'crate', 'sandbag', 'container', 'tower']);   // v305: solids the third-person camera must not enter
import { isJangSet, makeHero, makeSkin, setJangSet, loadDance, loadSad } from './glbactor.js';
import { cityVeh, STYLE_GEO } from './cityveh.js';
import { setCityCamera, charCar, restoreCar, CULL } from './cityvis.js';
import { flashPolice } from './hcar.js';
import { Wanted } from './wanted.js';
import { CopGhosts, copSnapshot } from './copnet.js';
import { DayNight } from './daynight.js';
import { Weather } from './weather.js';
import { OPT, saveOpts } from './opts.js';
import { Peds } from './peds.js';
import { REPAIR, HOMES, homeSpawn, homeZone, ARMS, AUTOS, SUMMIT } from './gta.js';
import { ShopPreview } from './shopprev.js';
import { Wallet, WEAPONS, WEAPON_ORDER, wcls, PAY, carPrice, money as fmtMoney, GTA_JET } from './economy.js';
import { GtaJet } from './gtajet.js';   // v858: GTA only
import { findRoute } from './nav.js';
import { Minimap } from './minimap.js';
import { MissionClient } from './missionui.js';
import { VIS, ensureFont, harisTexture, arrowTexture, makeSky, makeWater, buildScenery, Particles, Ambient } from './scenery.js';
import * as A from './audio.js';
import { bodyHalf } from './hitbox.js';
import { hitCode, addHit } from './cardamage.js';
import { Net } from './net.js';
import { Voice } from './voice.js';
import { preloadAssets } from './preload.js';
import './guide.js';
import { throwModel } from './weaponmodels.js';
import { SteelShields } from './steelshield.js';   // v759
import { supportY as cmbSupportY } from './combat.js';
import { shieldSpot as cmbShieldSpot, placeShield as cmbPlaceShield, tickShields as cmbTickShields, shieldHooks as cmbShieldHooks, rayWalls as cmbRayWalls } from './combat.js';
import { MAPID, GOJRA, setMap } from './mapid.js';
import { GJ } from './gojra.js';
import { IGPU } from './gpuinfo.js';
import { makePoolWater, makeCaustics } from './poolwater.js';
import { ADS_HTML, ADS_KIND, ADS_FOV } from './ads.js';
import { FpvView, FPV } from './fpv.js';
import { IS_LITE } from './assetver.js';   // v794 (WIP): the 3D first-person iron-sight view
const FPV_ON = !/[?&]fpv=0/.test(location.search);
import { CAR_SPECS, newCar, stepCar, buildCarMesh, animateCar } from './car.js';
import { addJangJeepPhoto } from './hjeep.js';
import { GTA_JEEP } from './gtaphoto.js';

const P0 = { ...P };   // the cartoon-game physics; the city overrides them with real-world numbers (see Race constructor)
const $ = (id) => document.getElementById(id);
const IS_DESKTOP = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches && matchMedia('(hover: hover)').matches && !matchMedia('(pointer: coarse)').matches;   // a laptop / PC with a mouse (even a touchscreen laptop): keyboard + mouse only
const IS_ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
const IS_IPHONE = typeof navigator !== 'undefined' && /iPhone|iPod/i.test(navigator.userAgent || '');   // v781: SUPER FRIENDLY (6 lives) is for iPhone players only
const IS_IOS = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (/Macintosh/i.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1));   // v476: iPhone / iPad also download everything
const IS_TOUCH = !IS_DESKTOP && ((typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || ((typeof navigator !== 'undefined' && navigator.maxTouchPoints) || 0) > 0);
/* v535: nothing on a phone may drag the page around: a touch that starts outside a scrollable panel (or on a panel that cannot scroll) is swallowed; pinch / double-tap zoom is off too */
if (IS_TOUCH && typeof document !== 'undefined') {
  const scrollable = (n) => { while (n && n !== document.body && n.nodeType === 1) { const cs = getComputedStyle(n); if ((/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) || (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 1)) return n; n = n.parentNode; } return null; };
  let sy = 0;
  document.addEventListener('touchstart', (e) => { sy = e.touches[0] ? e.touches[0].clientY : 0; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) { e.preventDefault(); return; }
    const t = e.target; if (t && t.tagName && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    const sc = scrollable(t); if (!sc) { if (e.cancelable) e.preventDefault(); return; }
    const dy = (e.touches[0] ? e.touches[0].clientY : sy) - sy;   // at the top / bottom end of a list, pulling further must not drag the page
    if ((dy > 0 && sc.scrollTop <= 0) || (dy < 0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1)) { if (e.cancelable) e.preventDefault(); }
  }, { passive: false });
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault());
}
const touch = { x: 0, y: 0, jump: false, grab: false, sl: 0, sr: 0, gas: 0, brk: 0, hb: 0, bs: 0 };
let sprintLock = false;   // v213: PUBG-style SPRINT LOCK on a phone: push the stick all the way up into the lock icon and let go - the character keeps sprinting forward until you touch the stick again
function setSprintLock(on) {
  sprintLock = !!on; const j = document.getElementById('joy'), k = document.getElementById('joy-knob'); if (j) { j.classList.toggle('locked', sprintLock); if (!sprintLock) j.classList.remove('arm'); }
  if (sprintLock) { touch.x = 0; touch.y = 1; if (k) k.style.transform = 'translate(-50%, calc(-50% - 56px))'; } else { if (touch.x === 0 && touch.y === 1) touch.y = 0; if (k && j && !j.classList.contains('on')) k.style.transform = 'translate(-50%, -50%)'; }
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const NADE_DUR = [1.12, 1.3, 1.4, 1.47, 1.47], NADE_REL = [0.64, 0.75, 0.643, 0.614, 0.545], NADE_HOLDK = 0.86, NADE_HOLDF = [0.42, 0.645, 0.42, 0.528, 0.469];   /* v782: absolute hold frame per mode (standing/moving: hand up beside the head like PUBG) */   /* v615: HOLD the fire button and the arm stays cocked back at NADE_HOLDK x the release point; letting go finishes the throw */   // grenade throw clips: on the move / crouched toss / standing throw (seconds, release point 0..1)
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const fmtT = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`; };
const ord = (n) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th');
const MEDAL = ['\u{1F947}', '\u{1F948}', '\u{1F949}'];

// ------------------------------------------------------------------ renderer
let canvas = $('c');
let renderer;
// v390: BUDGET PHONES START ON LOW (they used to start on full settings and only slowly step down). Only Android phones with a weak GPU / little memory are detected; laptops and iPhones are never touched by this.
const GPU_NAME = (() => { try { if (!/Android/i.test(navigator.userAgent || '')) return '';   /* v532: the probe context is only needed to spot weak ANDROID GPUs; iPhones / laptops skip it (one GL context less - iOS refuses new contexts when memory is short) */
  const c = document.createElement('canvas'), g = c.getContext('webgl') || c.getContext('experimental-webgl'); if (!g) return ''; const e = g.getExtension('WEBGL_debug_renderer_info'), r = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return r; } catch { return ''; } })();
const AUTO_LOW = (() => { try {
  if (localStorage.getItem('ph_low') !== null || !IS_TOUCH) return false;   // the player's own choice (menu GFX button) always wins; desktops are never auto-lowered
  const ua = navigator.userAgent || ''; if (/iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return false;   // iPhone / iPad: never
  if (localStorage.getItem('ph_auto') === '1') return true;   // an earlier session had to lower the graphics itself: start low straight away
  if (!/Android/i.test(ua)) return false;
  const weakGpu = /Mali-(T\d|400|450|G31|G51|G52|G57)|PowerVR|Adreno \(TM\) ([2-5]\d\d|61[0-2])\b|Adreno.*\b(30|40|50)\d\b/i.test(GPU_NAME);
  return weakGpu || (navigator.deviceMemory || 8) <= 4;
} catch { return false; } })();
const LOW0 = (() => { try { return localStorage.getItem('ph_low') === '1'; } catch { return false; } })() || AUTO_LOW;
{
  /* v532: iPhone Chrome / Safari can refuse the first WebGL context ("Error creating WebGL context") when memory is short (many tabs open) or the full-quality options are too much. Try the full options first, then plainer ones, then reload once by itself. */
  const tries = [{ antialias: !LOW0, powerPreference: 'high-performance' }, { antialias: false }, { antialias: false, alpha: false, stencil: false, depth: true, precision: 'mediump' }, { antialias: false, powerPreference: 'low-power', stencil: false }]; let le = null, why = '';
  /* v824: the browser's own reason (statusMessage) for a refused context is kept and shown; every try after the first uses a FRESH canvas (a canvas that failed once can stay refused on iOS) */
  for (let i = 0; i < tries.length; i++) { try { if (i > 0) { const nc = canvas.cloneNode(false); canvas.replaceWith(nc); canvas = nc; } canvas.addEventListener('webglcontextcreationerror', (e) => { why = (e && e.statusMessage) || why; }); renderer = new THREE.WebGLRenderer({ canvas, ...tries[i] }); le = null; break; } catch (e) { le = e; } }
  if (!renderer) {
    let n = 0; try { n = +(sessionStorage.getItem('ph_glretry') || 0) || 0; sessionStorage.setItem('ph_glretry', String(n + 1)); } catch { /* ignore */ }
    const again = n < (IS_TOUCH ? 5 : 1), lp = document.querySelector('#loader p');   /* v874: a laptop gets one automatic fresh start only (more cannot help a blocked GPU), then clear steps */
    let diag = ''; if (!IS_TOUCH) { try { const c1 = document.createElement('canvas'), c2 = document.createElement('canvas'), g2 = c2.getContext('webgl2'), g1 = g2 || c1.getContext('webgl') || c1.getContext('experimental-webgl'); let gn = ''; if (g1) { const x = g1.getExtension('WEBGL_debug_renderer_info'); gn = x ? String(g1.getParameter(x.UNMASKED_RENDERER_WEBGL)).slice(0, 70) : ''; } diag = '\nWebGL2: ' + (g2 ? 'yes' : 'NO') + '  |  WebGL1: ' + (g1 ? 'yes' : 'NO') + (gn ? '  |  GPU: ' + gn : ''); } catch { /* ignore */ } }   /* v824: up to 5 automatic fresh starts (a failed page frees its graphics memory when it reloads), a bit longer apart each time, then a RETRY button */
    const reason = ' [' + String((le && le.message) || 'no context') + (why ? ' / ' + why : '') + ']';
    if (lp) lp.textContent = again ? 'Starting 3D graphics again (' + (n + 1) + '/5)...' + reason : (IS_TOUCH ? 'Your phone refused to start 3D graphics (usually low memory or Lockdown Mode). Close other Safari tabs and apps, then tap RETRY.' + reason : "Your computer's browser could not start the 3D graphics (WebGL2) this game needs.\n1) Chrome: Settings > System > turn ON 'Use graphics acceleration when available', then RELAUNCH Chrome.\n2) Update the graphics driver (Windows Update, or the Intel / NVIDIA / AMD website).\n3) Try Microsoft Edge or Firefox.   4) Close other tabs / programs, then press RETRY.\n(If WebGL2 says NO below after all this, the graphics chip is too old for this game.)" + diag + '\n' + reason);
    if (!again && lp && !IS_TOUCH) { lp.style.cssText += ';white-space:pre-line;max-width:min(680px,92vw);margin:0 auto;text-align:center;line-height:1.45;font-size:14px;letter-spacing:0'; }
    if (!again && lp) { try { const bt = document.createElement('button'); bt.textContent = 'RETRY'; bt.style.cssText = 'margin-top:14px;padding:12px 30px;font:800 16px system-ui;letter-spacing:2px;border:0;border-radius:10px;background:#f5b400;color:#111'; bt.onclick = () => { try { sessionStorage.setItem('ph_glretry', '0'); } catch { /* ignore */ } location.reload(); }; lp.parentNode.appendChild(bt); } catch { /* ignore */ } }
    try { const a = JSON.parse(localStorage.getItem('ph_ev') || '[]'); a.push({ t: Date.now(), n: 'gl-fail', h: false, i: String((le && le.message) || '') + (why ? ' / ' + why : '') }); localStorage.setItem('ph_ev', JSON.stringify(a.slice(-10))); } catch { /* ignore */ }
    if (again) setTimeout(() => location.reload(), 1200 + n * 900);
    window.__glFail = true; throw le;
  } else { try { sessionStorage.removeItem('ph_glretry'); } catch { /* ignore */ } }
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const MAXDPR = Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2);
const WEAK_PC = (() => { try { return !IS_TOUCH && IGPU && localStorage.getItem('ph_pretty') !== '1' && localStorage.getItem('ph_weak') !== '0' && !/[?&]weak=0/.test(location.search); } catch { return false; } })();   /* v658 LOW-END PC (a laptop with Intel UHD / HD / Iris graphics, e.g. a Lenovo E14): the frame there is limited by the processor feeding the graphics chip (every draw call costs), so BALANCED starts with no sun shadows (about 50 draw calls and 270k triangles less), a 100 % render scale and a shorter haze / draw distance (the far town blocks are not drawn). Fast PCs (a gaming laptop with its own graphics card, a Mac) and every phone are NOT touched; PRETTY is always full quality. */
const Q = { dpr: IS_TOUCH ? Math.min(MAXDPR, 1.0) : Math.min(MAXDPR, WEAK_PC ? 1.0 : 1.25), t: 0, frames: 0, good: 0, shadows: !WEAK_PC, warm: 3, far: IS_TOUCH ? 380 : WEAK_PC ? 520 : 700, weak: WEAK_PC };   // far = draw distance (m) of the city
function resize() {
  if (!stage) return;
  renderer.setPixelRatio(Q.dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false); resize.w = window.innerWidth; resize.h = window.innerHeight;
  stage.camera.aspect = window.innerWidth / window.innerHeight; stage.camera.updateProjectionMatrix();
  if (race) { race.camera.aspect = window.innerWidth / window.innerHeight; race.camera.updateProjectionMatrix(); race.particles.setScale(renderer.domElement.height); if (race.fxP) race.fxP.setScale(renderer.domElement.height); }
  stage.particles.setScale(renderer.domElement.height);
}
/* v297: how busy is this device? a timer asks to run every 250 ms; the delay it really gets is the time the main thread was blocked. The in-game PING contains that delay (the pong waits in the queue behind a slow frame), which is why a phone on the SAME wifi showed 1200 ms while the laptop showed 300 ms. */
const LAG = { avg: 0, max: 0, last: performance.now() };
try { setInterval(() => { const n = performance.now(), d = Math.max(0, n - LAG.last - 250); LAG.last = n; LAG.avg = LAG.avg * 0.85 + d * 0.15; LAG.max = Math.max(d, LAG.max * 0.97); }, 250); } catch { /* noop */ }
window.__lag = LAG;
function goWeak() {   // v658: switch to the LOW-END PC mode while playing (see WEAK_PC)
  if (Q.weak || Q.pretty || Q.low || IS_TOUCH) return; Q.weak = true; Q.shadows = false; if (Q.dpr > 1) { Q.dpr = 1; resize(); } Q.far = Math.min(Q.far, 520);
  if (race) { race.setShadows(false); race.setFar(); try { race.scene.traverse((o) => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.transmission > 0) { m.transparent = true; m.opacity = Math.min(m.opacity, 0.32); m.depthWrite = false; m.transmission = 0; } }); } catch { /* noop */ } try { race.toast && race.toast('Low-end PC mode switched on: lighter graphics for smooth play (GFX button in the menu)', 4); } catch { /* noop */ } }
}
function adaptQuality(dt) { // keeps it lag-free on weak laptops: lowers resolution first, then shadows
  if (Q.low) return;
  if (IS_TOUCH && !Q.low2 && Q.warm <= 0) { Q.lagT = (Q.lagT || 0) + (LAG.avg > 90 ? dt : -dt * 0.5); if (Q.lagT < 0) Q.lagT = 0; if (Q.lagT > 8) { Q.low2 = true; try { if (localStorage.getItem('ph_low') === null) localStorage.setItem('ph_auto', '1'); } catch { /* ignore */ } Q.dpr = 0.62; Q.shadows = false; Q.far = 240; if (race) { race.setShadows(false); race.setFar(); } resize(); try { race && race.toast && race.toast('Phone is overloaded: graphics lowered to keep the game smooth', 3.5); } catch { /* noop */ } } }   // v297: still stalling after the normal steps: drop to the lightest look (the phone answers the network late otherwise)
  if (Q.low2 || Q.pretty) return;   /* v610: PRETTY never eases itself (the phone-overload emergency above still works) */
  if (Q.warm > 0) { Q.warm -= dt; return; }
  Q.t += dt; Q.frames++;
  if (Q.t < 1.2) return;
  const fps = Q.frames / Q.t; Q.t = 0; Q.frames = 0;
  if (!IS_TOUCH && !Q.weak && !Q.pretty) { if (fps < 36) Q.bad = (Q.bad || 0) + 1; else if (fps >= 42) Q.bad = 0; if (Q.bad >= 4) { Q.bad = 0; goWeak(); } }   /* v658: a weak PC whose graphics chip the browser does not name (so it was not recognised as Intel UHD) is switched to the low-end PC mode after about 5 s under 30 fps; a fast PC never gets there */
  if (fps < 40 && !IS_TOUCH) {   // v447 LAPTOP SMOOTH: only a laptop that really stays under 40 fps ever gets here (a fast machine never does). A match frame in town is ~600 draw calls / ~1 million triangles, so the first thing to cut is how FAR the map is drawn (that is what an integrated GPU chokes on), then the sun shadows, only then the resolution (the picture stays sharp as long as possible)
    Q.good = 0; let did = '';
    if (Q.far > 480) { Q.far = Math.max(480, Q.far - (race && race.jang ? 220 : 110)); if (race) race.setFar(); did = 'far'; }
    else if (Q.shadows && !Q.shHalf) { Q.shHalf = true; did = 'shadowrate'; }
    else if (Q.shadows && fps < 34) { Q.shadows = false; if (race) race.setShadows(false); did = 'shadows'; }
    else if (Q.dpr > 0.85) { Q.dpr = Math.max(0.85, Q.dpr - 0.15); resize(); did = 'dpr'; }
    else if (Q.far > 380) { Q.far = Math.max(380, Q.far - 50); if (race) race.setFar(); did = 'far'; }
    if (did && !Q.told) { Q.told = true; try { race && race.toast && race.toast('Graphics eased a little to keep the game smooth (GFX button in the menu)', 3.5); } catch { /* noop */ } }
  } else if (fps < 40) {
    Q.good = 0;
    if (Q.dpr > 0.7) { Q.dpr = Math.max(0.7, Q.dpr - 0.2); resize(); }
    else if (Q.shadows && fps < 30) { Q.shadows = false; if (race) race.setShadows(false); }
    else if (Q.far > (IS_TOUCH ? 320 : 480)) { Q.far = Math.max(IS_TOUCH ? 320 : 480, Q.far - 60); if (race) race.setFar(); }
  } else if (fps > 58) {
    if (++Q.good >= 3 && Q.dpr < Math.min(MAXDPR, 1.75)) { Q.dpr = Math.min(Math.min(MAXDPR, 1.75), Q.dpr + 0.1); Q.good = 0; resize(); }
  } else Q.good = 0;
}
try { const sv = localStorage.getItem('ph_low'); Q.low = sv === '1'; if (sv === null && IS_TOUCH && (((navigator.hardwareConcurrency || 4) <= 2) || ((navigator.deviceMemory || 4) <= 2))) Q.low = true; } catch { Q.low = false; } if (AUTO_LOW) { Q.low = true; Q.auto = true; } // old/weak phones (e.g. iPhone 7) start on LOW automatically; each player can switch it in the menu
try { Q.pretty = !Q.low && localStorage.getItem('ph_pretty') === '1'; const fv = parseInt(localStorage.getItem('ph_fps') || '0', 10); Q.fps = fv === 30 || fv === 60 ? fv : 0; } catch { Q.pretty = false; Q.fps = 0; }   // v610: three graphics levels (SMOOTH = low, BALANCED = the normal automatic one, PRETTY) and a frame-rate lock
if (Q.low) { Q.dpr = IS_ANDROID ? 0.6 : 0.7; Q.shadows = false; Q.far = 260; }
else if (Q.pretty) { Q.far = IS_TOUCH ? 560 : 1300; Q.dpr = IS_TOUCH ? Math.min(MAXDPR, 1.5) : Math.min(MAXDPR, 2); Q.shadows = true; }
/* v658 THE BIG ONE for weak PCs / phones: the parked cars' glass (and any other glass in a model file) uses glTF 'transmission' (MeshPhysicalMaterial). The moment ONE such pane is on the screen, three.js draws EVERY solid object of the scene a second time into an extra picture first (measured on Gojra: 464 draw calls with it, 277 without - the whole frame cost doubled and the Lenovo E14 sat at 15 fps). On low-end settings the glass becomes ordinary see-through glass instead (same look, half the work). High-end PCs / phones on normal settings keep the real transmission glass. */
try { const LITE_GLASS = () => Q.weak || Q.low || Q.low2, PD = THREE.MeshPhysicalMaterial.prototype;
  Object.defineProperty(PD, 'transmission', { configurable: true, enumerable: true, get() { return this._transmission; }, set(v) {
    if (v > 0 && LITE_GLASS()) { this.transparent = true; this.opacity = Math.min(this.opacity, 0.32); this.depthWrite = false; v = 0; }
    if ((this._transmission > 0) !== (v > 0)) this.version++;
    this._transmission = v; } }); } catch { /* the real transmission stays */ }
function applyGfx() {
  if (Q.low) { Q.dpr = IS_ANDROID ? 0.6 : 0.7; Q.shadows = false; Q.far = 260; } else if (Q.pretty) { Q.far = IS_TOUCH ? 560 : 1300; Q.dpr = IS_TOUCH ? Math.min(MAXDPR, 1.5) : Math.min(MAXDPR, 2); Q.shadows = true; Q.shHalf = false; Q.warm = 3; } else { Q.far = IS_TOUCH ? 480 : Q.weak ? 520 : 1100; Q.dpr = IS_TOUCH ? Math.min(MAXDPR, 1.0) : Math.min(MAXDPR, Q.weak ? 1.0 : 1.5); Q.shadows = !Q.weak; Q.shHalf = false; Q.warm = 3; }
  if (race) { race.setShadows(Q.shadows); race.setFar(); }
  resize();
}
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// ------------------------------------------------------------------ app state
const app = { screen: 'title', mode: 'single', name: localStorage.getItem('ph_name') || '', char: +(localStorage.getItem('ph_char') || 0), skin: +(localStorage.getItem('ph_skin') || localStorage.getItem('ph_char') || 0), zom: localStorage.getItem('ph_zom') === '1', level: 0, net: null, room: null, myId: null, pendingJoin: null, muted: false };
let race = null, stage = null, thumbs = [];
const best = (l) => +(localStorage.getItem('ph_best_' + l) || 0);

// ------------------------------------------------------------------ menu stage (3D scene behind menus)
// vehicle index in the net flags: 4 bits at bit 9 + 1 more bit at bit 24 + 1 at bit 29 (64 vehicles)
const carFlagBits = (i) => ((i & 15) << 9) | (((i >> 4) & 1) << 24) | (((i >> 5) & 1) << 29);
const LOCALCAR = 67108864;   // net flag: driving a car taken from the traffic (it exists only in that player's game; the model id travels in 'vm')
const WNAME = [null, 'bat', 'pistol', 'ak'];
const wnameOf = (w) => ((w & 16) && !(w & 3) ? 'grenade' : (w & 3) === 3 && (w & 16) ? 'sniper' : WNAME[w & 3]);   // (bit 16 with no weapon bits = a grenade in the hand)   // the wire code: 2 bits of weapon, bit 16 turns the rifle slot into the sniper
const RSCOPE = new Set(['ak', 'ak49', 'm4']), GL_GUNS = RSCOPE, ACOG_FOV = 46;   /* v547: red-dot sight: about 1.3x (PUBG), not the 3x ACOG */   // v481: the rifle scope (ACOG): one fixed zoom of about 3x, far less than the Kar98 telescope
const SCOPE_FOV = [40, 26, 16, 10, 6];   // sniper zoom levels (field of view in degrees): wide -> very tight
const isGun = (w) => !!w && w !== 'bat' && w !== 'grenade' && !!WEAPONS[w] && !WEAPONS[w].melee;
const PAX = 33554432;   // net flag: riding as a passenger (the vehicle index is in the same bits as for a driver)
const HEALK = { med: 1, inject: 2, pills: 3, drink: 3 };   // v393: which heal item is in the hand (2 bits in the weapon code, bits 5-6)
const USEFLAG = 1073741824;   // net flag bit 30: using a heal item / pills (everybody sees the hand-to-face pose)
const PAXSEAT = 27;   // net flag bits 27-28: which passenger seat (0..2) I sit in
const carFlagIdx = (f) => ((f >> 9) & 15) | (((f >> 24) & 1) << 4) | (((f >> 29) & 1) << 5);

const PV_BG = new THREE.Color('#0b0d10');
// v228: the lobby backdrop (instead of the beach): a dusk sky in the colours of the game - warm Punjabi sunset for GTA, cold olive battlefield dusk for Jang - over a dark floor with a glowing ring
const lobbyBgTex = (jang) => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  const st = jang ? [[0, '#0d1418'], [0.45, '#27363a'], [0.72, '#6b6a4a'], [0.86, '#c98a3c'], [1, '#2a2418']] : [[0, '#1a1034'], [0.4, '#6a2a5a'], [0.7, '#e2603a'], [0.86, '#ffb347'], [1, '#3a2018']];
  st.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

// v204: the animations the player can try on the profile page. To add a new fun animation later: add ONE line here ( run(t) returns the actor state + an optional height y ).
const jumpArc = (t) => { const k = (t % 1.5) / 1.5; if (k > 0.9) return { st: { grounded: true } }; const u = k / 0.9, y = Math.sin(u * Math.PI) * 1.05; return { y, st: { grounded: false, vy: Math.cos(u * Math.PI) * 6.5 } }; };
const ANIMS = [
  { id: 'idle', label: 'IDLE', run: () => ({}) },
  { id: 'walk', label: 'WALK', run: () => ({ st: { speed: 1.6 } }) },
  { id: 'run', label: 'RUN', run: () => ({ st: { speed: 5.2 } }) },
  { id: 'jump', label: 'JUMP', run: jumpArc },
  { id: 'crouch', label: 'CROUCH', run: () => ({ st: { crouch: true } }) },
  { id: 'prone', label: 'PRONE', run: () => ({ st: { prone: true } }) },
  { id: 'crawl', label: 'CRAWL', run: () => ({ st: { prone: true, speed: 0.7 } }) },
  { id: 'aim', label: 'RIFLE AIM', run: () => ({ st: { weapon: 'ak', aiming: true } }) },
  { id: 'rifle', label: 'RIFLE WALK', run: () => ({ st: { weapon: 'ak', speed: 1.6 } }) },
  { id: 'punch', label: 'PUNCH', run: (t) => ({ st: { punch: (t % 0.9) / 0.9 } }) },
  { id: 'wave', label: 'WAVE', run: () => ({ st: { gesture: 'wave' } }) },
  { id: 'hi', label: 'SAY HI', run: () => ({ st: { gesture: 'hi' } }) },
  { id: 'salute', label: 'SALUTE', run: () => ({ st: { gesture: 'salute' } }) },
  { id: 'cheer', label: 'CHEER', run: () => ({ st: { gesture: 'cheer' } }) },
];
class Stage {
  constructor() {
    const v = VIS.fun;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(v.fog, 70, 420);
    this.scene.environment = envTex; this.scene.environmentIntensity = 0.7;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1500);
    this.sky = makeSky(v); this.scene.add(this.sky);
    this.water = makeWater(v, -3); this.scene.add(this.water);
    this.scene.add(new THREE.HemisphereLight(v.hemiSky, v.hemiGround, 1.0));
    const sun = new THREE.DirectionalLight(v.sun, 2.4); sun.position.set(-10, 18, 14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    this.scene.add(sun); this.sun = sun;
    // podium
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 });
    const floor = this.floorM = new THREE.Mesh(new THREE.CylinderGeometry(15, 14, 2, 48), mat('#ff9ccf')); floor.position.y = -1; floor.receiveShadow = true; this.scene.add(floor);
    const ring = this.ringM = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 0.1, 48), mat('#fff3fb')); ring.position.y = 0.02; ring.receiveShadow = true; this.scene.add(ring);
    this.tops = [0.8, 1.25, 1.25, 0.8];
    [[-4.5, 0.8, '#7be8a0'], [-1.5, 1.25, '#5fc2ff'], [1.5, 1.25, '#ffd23f'], [4.5, 0.8, '#ff9ccf']].forEach(([x, h, c]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, h, 32), mat(c)); p.position.set(x, h / 2, -0.5); p.castShadow = p.receiveShadow = true; this.scene.add(p); (this.pods = this.pods || []).push(p);
    });
    this.slotPos = [[-4.5, 0.8, -0.5], [-1.5, 1.25, -0.5], [1.5, 1.25, -0.5], [4.5, 0.8, -0.5]];
    // HARIS floor decal + sky banner
    const tex = harisTexture('HARIS');
    const dm = this.decalM = new THREE.Mesh(new THREE.PlaneGeometry(11, 4.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    dm.rotation.x = -Math.PI / 2; dm.position.set(0, 0.1, 4.4); this.scene.add(dm);

    this.chars = [0, 1, 2, 3].map((id) => { const c = makeHero(id); this.scene.add(c.group); return { c, tag: null, name: null, show: true, scale: 1, hop: 0, skin: id }; });
    this.ambient = new Ambient('fun', 160); this.scene.add(this.ambient.points);
    this.particles = new Particles(360); this.scene.add(this.particles.points);
    // v204: the player PREVIEW (profile page): a dark studio with ONE player doing the animation picked with the buttons, on the left of the screen
    this.pdisc = new THREE.Group();
    { const d = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.08, 40), new THREE.MeshStandardMaterial({ color: '#1b1f24', roughness: 0.6, metalness: 0.2 })), r = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.12, 48), new THREE.MeshBasicMaterial({ color: '#d93a3a', side: THREE.DoubleSide }));
      d.position.y = -0.04; r.rotation.x = -Math.PI / 2; r.position.y = 0.006; this.pdisc.add(d, r); this.pdisc.visible = false; this.scene.add(this.pdisc); }
    this.lbg = new THREE.Group();   // lobby floor
    { const d = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.3, 0.3, 56), new THREE.MeshStandardMaterial({ color: '#15191c', roughness: 0.75, metalness: 0.15 })); d.position.y = -0.16; d.receiveShadow = true;
      const r = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.32, 64), new THREE.MeshBasicMaterial({ color: '#f5b301' })); r.rotation.x = -Math.PI / 2; r.position.y = 0.006;
      const r2 = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.46, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.006;
      this.lbg.add(d, r, r2); this.lbg.visible = false; this.scene.add(this.lbg); }
    this.lobbyBg = { gta: lobbyBgTex(false), jang: lobbyBgTex(true) };
    this.mode = 'title'; this.sel = 0; this.t = 0; this.lobby = []; this.pv = { slot: 0, anim: 'idle', t: 0 };
    this.bgNormal = this.scene.background;
  }
  // the look of slot i (0..3 = GTA heroes, 4..7 = Jang soldiers): swap the 3D model when it changes
  setSkin(i, skin) {
    const o = this.chars[i]; skin = skin | 0; if (!o || o.skin === skin) return;
    const keepName = o.name; this.setName(i, null);
    this.scene.remove(o.c.group); if (o.c.dispose) o.c.dispose();
    o.c = makeActor(i, false, skin); o.skin = skin; this.scene.add(o.c.group); o.name = undefined; this.setName(i, keepName);
  }
  setName(i, name) {
    const o = this.chars[i];
    if (o.name === name) return;
    if (o.tag) { o.c.group.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); o.tag = null; }
    o.name = name;
    if (name) { o.tag = makeNameTag(name, CHARACTERS[i].color); o.tag.position.set(0, o.c.height + 0.55, 0); o.c.group.add(o.tag); }
  }
  setTitle(sel = -1) { this.mode = 'title'; this.sel = sel; this.lobby = []; this.lobbyDup = false; if (this.xa) this.clearLobbyDup(); this.chars.forEach((o, i) => { o.show = true; this.setName(i, null); }); }
  // v288: a team room can have the SAME character several times (up to 12 players): then everybody gets their own actor, in rows, instead of one model per character
  setLobbyDup(players) {
    if (!this.xa) this.xa = new Map(); this.chars.forEach((o, i) => { o.show = false; this.setName(i, null); }); const keep = new Set();
    players.forEach((p, k) => { const skin = p.skin === undefined ? p.char : p.skin; let e = this.xa.get(p.id);
      if (!e || e.char !== p.char || e.skin !== skin) { if (e) { this.scene.remove(e.c.group); if (e.c.dispose) e.c.dispose(); } e = { c: makeActor(p.char, false, skin), char: p.char, skin, tag: null, name: null, slot: 0, scale: 1 }; this.scene.add(e.c.group); this.xa.set(p.id, e); }
      e.slot = k; keep.add(p.id);
      if (e.name !== p.name) { if (e.tag) { e.c.group.remove(e.tag); e.tag.material.map.dispose(); e.tag.material.dispose(); e.tag = null; } e.name = p.name; e.tag = makeNameTag(p.name, CHARACTERS[p.char].color); e.tag.position.set(0, e.c.height + 0.55, 0); e.c.group.add(e.tag); } });
    for (const [id, e] of this.xa) if (!keep.has(id)) { this.scene.remove(e.c.group); if (e.c.dispose) e.c.dispose(); this.xa.delete(id); }
  }
  clearLobbyDup() { if (!this.xa) return; for (const [, e] of this.xa) { this.scene.remove(e.c.group); if (e.c.dispose) e.c.dispose(); } this.xa.clear(); }
  setLobby(players) { this.mode = 'lobby'; this.lobby = players; this.lobbyDup = new Set(players.map((p) => p.char)).size !== players.length; if (this.lobbyDup) { this.setLobbyDup(players); return; } this.clearLobbyDup(); players.forEach((p) => this.setSkin(p.char, p.skin === undefined ? p.char : p.skin)); this.chars.forEach((o, i) => { const idx = players.findIndex((p) => p.char === i); o.show = idx >= 0; o.slot = idx; this.setName(i, idx >= 0 ? players[idx].name : null); }); }
  burst(i) { const p = this.slotPos[this.slotOf(i)]; this.particles.emit(p[0], p[1] + 1.4, p[2] + 0.5, 40, { rainbow: true, speed: 4, up: 6, life: 1.0, size: 0.35, gravity: 7 }); }
  slotOf(i) { if (this.mode === 'lobby') return [1, 2, 0, 3][Math.max(0, this.chars[i].slot) % 4]; return i; }
  setPreview(slot, skin) { this.setSkin(slot, skin); this.mode = 'preview'; this.sel = slot; this.pv.slot = slot; this.pv.t = 0; this.chars.forEach((o, i) => { o.show = i === slot; this.setName(i, null); }); }
  updatePreview(dt, cam) {
    const pv = this.pv, o = this.chars[pv.slot]; pv.t += dt; this.t += dt;
    const d = 5.0; cam.position.set(0, 1.05, d); cam.lookAt(0, 0.6, 0); this.sky.position.copy(cam.position);
    const halfW = Math.tan(cam.fov * Math.PI / 360) * d * cam.aspect, px = -halfW * 0.5;   // the middle of the LEFT half of the screen
    this.chars.forEach((c, i) => { c.c.group.visible = i === pv.slot; });
    this.pdisc.position.set(px, 0, 0);
    const an = ANIMS.find((a) => a.id === pv.anim) || ANIMS[0], r = an.run(pv.t) || {};
    o.c.group.visible = true; o.scale = 1; o.c.group.scale.setScalar(1);
    o.c.group.position.set(px, r.y || 0, 0); o.c.group.rotation.y = lerpAngle(o.c.group.rotation.y, (pv.turn === undefined ? 0.45 : pv.turn) + Math.sin(this.t * 0.5) * 0.12, Math.min(1, dt * 5));
    o.c.update(dt, Object.assign({ speed: 0, grounded: true, vy: 0, stun: 0, dive: 0, celebrate: false }, r.st || {}));
    this.ambient.points.visible = false;
  }
  update(dt) {
    this.t += dt;
    const cam = this.camera;
    this.camX = lerp(this.camX === undefined ? 0 : this.camX, this.mode === 'title' && cam.aspect > 1.2 ? 2.3 : 0, Math.min(1, dt * 3));   // on the title page the menu buttons sit on the right: slide the whole podium to the left so nobody hides behind them
    const pvOn = this.mode === 'preview';
    if (this.pods) for (const pd of this.pods) pd.visible = this.mode !== 'lobby' && !pvOn;
    if (this.floorM) { const lob = this.mode === 'lobby'; this.floorM.visible = this.ringM.visible = this.decalM.visible = !pvOn && !lob; this.sky.visible = this.water.visible = !pvOn && !lob; this.lbg.visible = lob; this.pdisc.visible = pvOn; this.ambient.points.visible = !pvOn; this.scene.background = pvOn ? PV_BG : lob ? (app.combat ? this.lobbyBg.jang : this.lobbyBg.gta) : this.bgNormal; }
    if (pvOn) { this.updatePreview(dt, cam); return; }
    if (this.mode === 'lobby') { cam.position.set(Math.sin(this.t * 0.3) * 0.5, 1.4, 5.3); cam.lookAt(0, window.innerHeight < 460 ? 0.95 : 0.8, 0); }   /* v724: a phone in landscape: the soldiers stand higher on the screen (they were 1.15 m up = pushed down behind the bottom panels) */   // v200: the lobby: everybody stands close and BIG, no podium
    else {    cam.position.set(Math.sin(this.t * 0.25) * 1.8 + this.camX, 2.9 + Math.sin(this.t * 0.4) * 0.15, 10.5); cam.lookAt(this.camX, 1.9, 0);}
    this.sky.position.copy(cam.position);
    this.water.material.uniforms.time.value = this.t;
    { const xon = this.mode === 'lobby' && this.lobbyDup, n = this.lobby.length || 1, per = n <= 5 ? n : Math.ceil(n / 2), sc = n <= 4 ? 1 : n <= 8 ? 0.8 : 0.68;
      if (this.xa) for (const [pid, e] of this.xa) { e.c.group.visible = xon; if (!xon) continue; const row = Math.floor(e.slot / per), col = e.slot % per, cnt = Math.min(per, n - row * per);
        e.scale = lerp(e.scale, sc, Math.min(1, dt * 8)); e.c.group.scale.setScalar(e.scale); e.c.group.position.set((col - (cnt - 1) / 2) * 2.3 * sc, 0, -row * 2.2); e.c.group.rotation.y = lerpAngle(e.c.group.rotation.y, Math.sin(this.t * 0.7 + e.slot) * 0.3, Math.min(1, dt * 4));
        const eg = this.emotesId && this.emotesId[pid]; e.c.update(dt, { speed: 0, grounded: true, vy: 0, stun: 0, dive: 0, celebrate: false, gesture: eg && this.t < eg.until ? eg.g : GESTURES[e.slot % 4] }); if (e.tag) e.tag.scale.set(2.4, 0.6, 1); } }
    this.chars.forEach((o, i) => {
      o.c.group.visible = o.show;
      if (!o.show) return;
      let p = this.slotPos[this.slotOf(i)];
      if (this.mode === 'lobby') { const n = this.lobby.length || 1, k = Math.max(0, o.slot | 0); p = [(k - (n - 1) / 2) * 2.4, 0, 0]; }
      const selected = this.mode === 'title' ? ((Math.floor(this.t / 3) % 4) === i) : (this.mode !== 'lobby' && this.sel === i);
      o.scale = lerp(o.scale, selected ? 1.18 : 1, Math.min(1, dt * 8));
      o.c.group.scale.setScalar(o.scale);
      o.hop = 0;
      o.c.group.position.set(p[0], p[1] + o.hop, p[2]);
      o.c.group.rotation.y = lerpAngle(o.c.group.rotation.y, this.mode === 'lobby' ? Math.sin(this.t * 0.7 + i) * 0.3 : Math.sin(this.t * 0.6 + i * 2) * 0.35, Math.min(1, dt * 4));
      o.c.update(dt, { speed: 0, grounded: true, vy: 0, stun: 0, dive: 0, celebrate: false, gesture: (this.emotes && this.emotes[i] && this.t < this.emotes[i].until) ? this.emotes[i].g : selected ? 'thumbs' : GESTURES[i] });
      if (o.tag) { o.tag.scale.set(2.4, 0.6, 1); }
    });
    this.ambient.update(this.t, cam.position);
    this.particles.update(dt);
  }
}

// ------------------------------------------------------------------ remote player
class Remote {
  constructor(info, scene) {
    this.info = info; this.id = info.id; this.name = info.name;
    this.model = makeActor(info.char, info.zom, info.skin); scene.add(this.model.group);
    this.tag = null; if (!NO_TEXT) { this.tag = makeNameTag(info.name, CHARACTERS[info.char].color); this.tag.position.set(0, this.model.height + 0.7, 0); this.model.group.add(this.tag); }
    this.snaps = []; this.x = 0; this.y = -50; this.z = 0; this.yaw = Math.PI; this.speed = 0; this.flags = 0; this.vy = 0; this.vx = 0; this.vz = 0; this.sw = 0; this.ds = []; this.dMin = 0; this.jit = 0; this.rs = 0; this.has = false; this.finished = false; this.lastLanded = false; this.rxAt = Date.now(); this.stunT = 0;
  }
  push(m) {
    if (m.rs !== this.rs) { this.snaps.length = 0; this.rs = m.rs; }
    const last = this.snaps[this.snaps.length - 1];
    this.rxAt = Date.now();
    if (last && m.ts <= last.ts) { if (last.ts - m.ts < 400) return; this.snaps.length = 0; this.ds.length = 0; } // slightly late / duplicate: ignore; big jump back (their clock re-synced): start a fresh timeline
    // Clock-proof timing: learn (arrival time - sender time) from the fastest recent packets, so a phone whose
    // clock sync is a bit off still plays the other player's movement smoothly instead of freezing.
    const now = Date.now(), d = now - m.ts;
    this.ds.push([now, d]); while (this.ds.length > 1 && now - this.ds[0][0] > 4000) this.ds.shift();
    let mn = Infinity; for (const x of this.ds) if (x[1] < mn) mn = x[1];
    this.dMin = mn; this.jit = this.jit * 0.92 + Math.abs(d - mn) * 0.08;
    this.snaps.push(m); if (this.snaps.length > 40) this.snaps.shift();
  }
  renderTime() { return Date.now() - this.dMin - clamp(80 + this.jit * 3, 80, 480); } // in the sender's clock
  update(renderTs, dt) {
    const s = this.snaps;
    if (!s.length) return;
    while (s.length > 2 && s[1].ts <= renderTs) s.shift();
    let a = s[0], b = s[1] || s[0], k = 0;
    if (s.length > 1) { const span = Math.max(1, b.ts - a.ts); k = clamp((renderTs - a.ts) / span, 0, 1 + 380 / span); } // may extrapolate up to 380 ms if packets are late
    const tx = lerp(a.x, b.x, k), ty = lerp(a.y, b.y, k), tz = lerp(a.z, b.z, k);
    if (!this.has) { this.x = tx; this.y = ty; this.z = tz; this.has = true; }
    else {
      const f = 1 - Math.exp(-28 * dt), px = this.x, pz = this.z;
      this.x += (tx - this.x) * f; this.y += (ty - this.y) * f; this.z += (tz - this.z) * f;
      if (dt > 0) { const k2 = 0.25; this.vx += ((this.x - px) / dt - this.vx) * k2; this.vz += ((this.z - pz) / dt - this.vz) * k2; }
    }
    this.yaw = lerpAngle(this.yaw, b.r, 1 - Math.exp(-16 * dt));
    this.speed = (b.a & 8192) ? 0 : lerp(a.sp, b.sp, clamp(k, 0, 1)); this.flags = b.a; this.w = b.w | 0; this.vm = b.vm | 0;
    if (Date.now() - this.rxAt > 700) { this.flags &= ~(2 | 4 | 16); this.speed = 0; } // their packets stopped (slow / hidden window): stand them up instead of freezing them lying down
    this.vy = s.length > 1 ? (b.y - a.y) / Math.max(0.02, (b.ts - a.ts) / 1000) : 0;
    const g = this.model.group;
    const WR0 = race && race.world, sw0 = !!(WR0 && WR0.terrain && WR0.seaSwim && !(this.flags & (256 | PAX)) && this.y < WR0.waterY + 0.1 && WR0.terrain(this.x, this.z) < WR0.waterY - 0.3);
    g.position.set(this.x, this.y - (sw0 ? 0.4 : 0), this.z); g.rotation.y = this.yaw;
    // a lost packet must never leave somebody lying down forever on my screen: stun is at most ~3.4 s long (a car knock-down: fly, roll, lie, get up)
    if (this.flags & 2) this.stunT = (this.stunT || 0) + dt; else this.stunT = 0;
    if (this.stunT > 3.4) this.flags &= ~2;
    const grounded = !!(this.flags & 1);
    const landed = grounded && !this.lastLanded; this.lastLanded = grounded;
    this.sw = (this.flags & 16) ? Math.min(1, (this.sw || 0.001) + dt / 0.42) : 0;
    const WR = race && race.world, swimming = !!(WR && WR.terrain && WR.seaSwim && !(this.flags & (256 | PAX)) && this.y < WR.waterY + 0.1 && WR.terrain(this.x, this.z) < WR.waterY - 0.3);
    if (this.nadeA) { const nd = NADE_DUR[this.nadeToss | 0] || 1.12, el = (performance.now() - this.nadeA) / 1000; this.nadeT = el / nd; if (this.nadeHd) { const hf = NADE_HOLDF[this.nadeToss | 0] ?? 0.55; if (this.nadeT >= hf && el < 180) this.nadeT = hf; else this.nadeHd = false; } if (this.nadeT >= 1 || (this.flags & (2 | 256 | PAX))) { this.nadeA = 0; this.nadeT = 0; this.nadeHd = false; } }   // somebody else is throwing a grenade (started by his 'gr' message)
    this.model.update(dt, { swim: swimming, speed: this.speed, grounded: swimming ? true : grounded, vy: this.vy, stun: this.flags & 2 ? 1 : 0, dive: this.flags & 4 ? 1 : 0, celebrate: !!(this.flags & 8), seated: !!(this.flags & (256 | PAX)), pax: !!(this.flags & PAX), bike: !!(this.onBike && (this.flags & (256 | PAX))), swing: this.sw, shield: !!(this.flags & 32), leader: !!this.leader, mega: !!(this.flags & 128), landed, crouch: !!(this.flags & 2097152), prone: !!(this.flags & 16777216), kick: !!(this.flags & 4194304), weapon: (this.flags & (256 | PAX | USEFLAG)) || (this.nadeA && this.nadeT >= (this.nadeToss ? 0.75 : 0.64)) || ((this.w & 8) && !(this.flags & (256 | PAX))) ? null : wnameOf(this.w), pour: !!(this.w & 8) && !(this.flags & (256 | PAX)), nade: this.nadeA ? this.nadeT : 0, nadeToss: this.nadeToss | 0, gesture: (this.flags & USEFLAG) ? 'phone' : undefined, heal: (this.flags & USEFLAG) ? ((this.w >> 5) & 3) : 0, aiming: !!(this.w & 4) && !(this.flags & (256 | PAX)), punch: (this.flags & 8388608) ? (this.pn = Math.min(0.95, (this.pn || 0.001) + dt / (!(this.flags & 4194304) && (this.w & 3) === 1 ? 0.85 : 0.62))) : (this.pn = 0), ...((this.w & 128) && race ? { phone: fmtMatch(race.levelTime), weapon: null, aiming: false, shooting: false } : null) });
  }
  dispose(scene) { scene.remove(this.model.group); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } this.model.dispose(); }
}

// ------------------------------------------------------------------ the race
const makeActor = (id, zom, skin) => zom && !isJangSet() ? makeHero(4) : (skin | 0) >= 4 ? makeSkin(skin) : makeHero(id);
let _beamTex = null;
function beamTexture() {
  if (_beamTex) return _beamTex; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,244,200,.9)'); gr.addColorStop(1, 'rgba(255,244,200,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(24, 128); g.lineTo(40, 128); g.lineTo(64, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; _beamTex = t; return t;
}
const WEAPON_ICON = { grenade: '<svg viewBox="0 0 32 32" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"><ellipse cx="16" cy="19" rx="8" ry="9"/><rect x="13" y="6.5" width="6" height="4" rx="1"/><path d="M19 8.5h5.5l2 3M12.5 11.6l-4-2.6" fill="none" stroke-width="2" stroke-linecap="round"/><path d="M10.5 15.5h11M9.5 19.5h13M10.5 23.5h11" stroke="#0b0e14" stroke-width="1.3" fill="none"/></svg>', sniper: '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h22l3-2.4h3M9 20l-1 5h4l1-5M14 15.5h8M16 15.5v-2.6h4v2.6"/><circle cx="16" cy="7" r="3.2"/><path d="M16 2.5v9M11.5 7h9" stroke-width="1.4"/></svg>', fist: '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M9 15V9.5a2.2 2.2 0 0 1 4.4 0V20M13.4 12.5V7.8a2.2 2.2 0 0 1 4.4 0V20M17.8 12v-3a2.2 2.2 0 0 1 4.4 0v11a7 7 0 0 1-7 6h-1a7 7 0 0 1-7-7v-4"/></svg>',
  bat: '<svg viewBox="0 0 32 32" fill="#fff" stroke="#fff" stroke-width="1" stroke-linejoin="round"><g transform="rotate(42 16 16)"><path d="M14.7 27 L14.7 17.5 C14.7 14.5 12.2 12.5 12.2 9 L12.2 5.5 C12.2 1.8 19.8 1.8 19.8 5.5 L19.8 9 C19.8 12.5 17.3 14.5 17.3 17.5 L17.3 27 Z"/><ellipse cx="16" cy="28.3" rx="2.6" ry="1.5"/></g></svg>',
  pistol: '<svg viewBox="0 0 32 32" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"><path d="M4 9h20l3 2v4h-9l-2 3v8h-5v-8l-1-3H6a2 2 0 0 1-2-2z"/></svg>',
  ak: '<svg viewBox="0 0 32 32" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"><path d="M1 13h9l2-2h12l2 1h5v3h-5l-1 2h-8l-1 6h-4l1-6H9l-3 3H1z"/></svg>' };
const ICON_ALT = { revolver: 'pistol', smg: 'ak', m4: 'ak', ak49: 'ak', shotgun: 'ak' };
const wIcon = (k) => WEAPON_ICON[k] || WEAPON_ICON[ICON_ALT[k]] || WEAPON_ICON.fist;
const BULLET_ICON = '<svg viewBox="0 0 32 32" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"><path d="M16 2.5c3.4 3 5 7 5 11.5v9H11v-9c0-4.5 1.6-8.5 5-11.5z"/><path d="M10 25.5h12v3.5H10z"/><path d="M10 22.5h12" stroke="#d6463c" stroke-width="1.6" fill="none"/></svg>';
let NO_TEXT = false; // city mode: no names, labels or speech anywhere in the world
const keys = new Set();
const press = { jump: false, dive: false, grab: false };

class Race {
  constructor(levelIdx, players, localId, o) {
    GTA_JEEP.on = !o.jang;
    this.jang = !!o.jang; this.level = levelIdx; this.meta = LEVEL_META[levelIdx]; NO_TEXT = !!this.meta.city; document.body.classList.toggle('city-mode', NO_TEXT);
    Object.assign(P, P0);
    if (NO_TEXT) Object.assign(P, { R: 0.3, H: 1.78, G: 15, RUN: 4.4, JUMP: 4.58, ACC: 20, DEC: 34, AIR: 2.5, AIR_DEC: 0.4, TERM: -55 });  // real-world walking / jumping
    this.multi = o.multi; this.localId = localId; this.players = players;
    this.t0 = o.t0; // multi: server ms ; single: performance.now() ms
    this.phase = 'countdown'; this.finished = false; this.over = false; this.finishTime = 0; this.finishedMap = new Map();
    this.camYaw = 0; this.camPitch = NO_TEXT ? 0.17 : 0.34; this.camDist = NO_TEXT ? 3.5 : 8.2; this.shoulder = 0; this.camPos = new THREE.Vector3(); this.camTarget = new THREE.Vector3(); this.camInit = false;
    this.sendT = 0; this.rs = 0; this.cpIdx = 0; this.cpCur = null; this.stepDist = 0; this.lastCount = 99; this.hudT = 0; this.hintT = 0; this.warnSec = -1;
    this.hang = null; this.hangCd = 0; this.hangHint = false; this.levelTime = -4; this.batCd = 0; this.swingT = 0; this.crouch = false; this.weapon = null; this.telescope = false; this.aiming = false; this.punchT = 0; this.punchCd = 0; this.punchPending = false; this.batPending = false; this.swingMega = false; this.fx = { turbo: 0, jump: 0, shield: 0, mega: 0 }; this.fxSig = '';

    const v = o.jang ? { ...VIS[this.meta.key], fog: '#c6dbef', horizon: '#d5e6f5', bottom: '#d5e6f5', top: '#2b86e6', sun: '#fff0cc', sunPos: [-55, 85, 45], sunI: 3.9, hemiSky: '#bcdcff', hemiGround: '#b8a77c', hemiI: 0.95 } : VIS[this.meta.key];   /* v616 JANG ONLY: a cool PUBG-blue haze (the city keeps its own sandy one) */   /* v659 SUNNY DAY: a brighter blue sky, a higher and whiter-warm sun (was a low orange one at 25 degrees: long shadows and a grey-orange cast), more sky light and a lighter haze */
    const scene = this.scene = new THREE.Scene();
    setTimeout(() => { try { if (this.scene === scene) this.fxs().tex(); } catch (e) { /* noop */ } }, 6000);   // v416: the fire / smoke textures are drawn in the background a few seconds after the match starts (not at the first throw)
    scene.background = new THREE.Color(v.fog); scene.fog = new THREE.Fog(v.fog, v.fogNear, v.fogFar); this.fogFarBase = v.fogFar; this.fogNearBase = v.fogNear; this.setFar();
    scene.environment = envTex; scene.environmentIntensity = v.env;
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.07, 1800);

    // v197: JANG has NOTHING to do with the GTA city - it gets an empty stand-in world (flat ground, no city, no scenery, no pedestrians, no police, no day/night), so it loads fast and uses little memory
    const { world, info } = o.jang ? buildEmptyLevel(o.jseed) : buildLevel(levelIdx, false, arrowTexture(), o.seed || 1);
    this.world = world; this.info = info; scene.add(world.group);
    world.onEvent = null;
    this.sky = makeSky(v); scene.add(this.sky);
    this.water = makeWater(v, world.waterY); scene.add(this.water);
    this.scenery = o.jang ? { update() {}, dispose() {} } : buildScenery(scene, this.meta.key, info, world);
    if (this.meta.city) { this.isTouch = IS_TOUCH; this.mission = new MissionClient(this, (msg) => app.net.send(msg)); this.mission.relock = () => tryLock(); this.peds = new Peds(scene, o.jang ? 0 : IS_TOUCH ? 16 : 28); this.wanted = new Wanted(this); this.peds.onVoice = (k, p) => { const dd = Math.hypot(p.x - this.camera.position.x, p.z - this.camera.position.z); const nw = performance.now(); if (k === 'hurt') { if (dd > 40) return; A.voice.grunt(0.95 * Math.max(0.3, 1 - dd / 40)); } else if (k === 'death') { if (dd > 45) return; A.voice.death(0.8 * Math.max(0.2, 1 - dd / 45)); } else { if (dd > 30 || nw - (this._scrT || 0) < 1400) return; { const cp = this.camera.position, fw = this._fw || (this._fw = new THREE.Vector3()); this.camera.getWorldDirection(fw); const dx = p.x - cp.x, dz = p.z - cp.z, dl = Math.hypot(dx, dz) || 1; if (!(p.actor && p.actor.group.visible) || (dx * fw.x + dz * fw.z) / dl < 0.3) return; }   /* people you cannot see never scream at you */ this._scrT = nw; A.voice.scream(0.8 * Math.max(0.35, 1 - dd / 30)); } }; /* far-away panic never screams at you out of nowhere */ this.initCityEconomy(info, scene); this.peds.blocked = (x, z) => { const S = this.world.solids; for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.y1 > 0.6 && s.y0 < 1.2 && x > s.x0 - 0.3 && x < s.x1 + 0.3 && z > s.z0 - 0.3 && z < s.z1 + 0.3 && s.name !== 'block') return true; } return false; }; this.peds.ground = (x, z) => (this.info.track && this.info.track.terrain ? this.info.track.terrain(x, z) : 0); const mc = $('minimap'); if (mc && typeof mc.getContext === 'function') { this.minimap = new Minimap(mc); } }
    // swimming pools (realistic water + caustics) and the speedway cars
    this.poolMeshes = [];
    for (const pl of world.pools) {
      if (pl.own) continue;   // v698: the Jang village pond draws its own water (villagedraw.js)
      const wm = makePoolWater(pl), u = wm.material.uniforms;
      u.fogC.value.set(v.fog); u.fogN.value = v.fogNear; u.fogF.value = v.fogFar; u.skyTop.value.set(v.top); u.skyHor.value.set(v.horizon);
      const cm = makeCaustics(pl); scene.add(wm, cm); this.poolMeshes.push({ wm, cm, pl });
    }
    this.cars = []; this.rolling = []; this.repairT = 0; this.drive = null; this.paxMode = false; this.lookT = 0; this.nearCar = null; this.hornCd = 0; this.skidT = 0;
    if (info.cars) {
      for (const cd of info.cars) { const mesh = buildCarMesh(cd.id, IS_TOUCH); if (cd.jang) addJangJeepPhoto(mesh); const bh = bodyHalf(mesh); mesh.rotation.order = 'YXZ'; mesh.position.set(cd.x, cd.y || (info.track && info.track.terrain ? info.track.terrain(cd.x, cd.z) : 0), cd.z); mesh.rotation.y = cd.yaw; scene.add(mesh); const st0 = newCar(cd.id, cd.x, cd.z, cd.yaw); if (bh) { st0.hl = Math.max(st0.hl || 0, bh.hl - 0.03); st0.hw = Math.max(st0.hw || 0, bh.hw - 0.03); } if (this.cars.length >= 12 && this.cars.length < 16 || this.cars.length >= 24 && cd.id < 23) st0.topCap = 36.1; /* mission cars: 130 km/h */ if (o.jang) { st0.jang = true; st0.topCap = ({ 33: 26.5, 36: 29.5, 34: 41, 35: 30.5 })[cd.id] || ((cityVeh(cd.id) || { top: 30 }).top * 0.88); }   /* v631 (Jang only): every vehicle a bit slower (jeep 95 km/h, bike 106, Civic 148, Mehran 110; was 105 / 117 / 180 / 125) and st.jang switches off the hill drag (see cityveh.js) */   /* v620 (Jang only): the jeep tops out at 105 km/h (was 120) and the dirt bike at 117 km/h (was 139); the engine power, grip and hill pull are NOT touched, so both still climb */ st0.y = cd.y || (info.track && info.track.terrain ? info.track.terrain(cd.x, cd.z) : 0); this.cars.push({ st: st0, mesh }); }
      this.racerOk = false;
      if (o.multi && app.pendingCars) { this.onCars(app.pendingCars); app.pendingCars = null; }
    }

    const hemi = this.hemi = new THREE.HemisphereLight(v.hemiSky, v.hemiGround, v.hemiI); scene.add(hemi);
    const sun = this.sun = new THREE.DirectionalLight(v.sun, v.sunI);
    this.sunDir = new THREE.Vector3(...v.sunPos).normalize().multiplyScalar(90);
    sun.castShadow = Q.shadows; sun.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
    const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 5; sc.far = 220; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);
    this.dn = null; if (this.meta.city && !o.jang) { this.dn = new DayNight({ scene, sky: this.sky, water: this.water, sun, hemi, world, pools: this.poolMeshes, vis: v, race: this }); this.weather = new Weather({ scene, race: this, mobile: IS_TOUCH }); this.dn.update(0); }

    this.jang = !!o.jang; setJangSet(this.jang);   // JANG: its own map. The GTA city, cars, pedestrians and scenery are hidden (not drawn at all); only sky, sea, lights and the battle island remain
    if (this.jang) { for (const c of scene.children) if (c !== this.sky && !c.isLight && c !== sun.target && !this.cars.some((q) => q.mesh === c)) c.visible = false; if (this.scenery && this.scenery.update) { const u = this.scenery.update; this.scenery.update = () => {}; this.scenery._u = u; } }
    this.particles = new Particles(IS_TOUCH ? 700 : 1200); scene.add(this.particles.points); this.particles.setScale(renderer.domElement.height);
    this.fxP = new Particles(IS_TOUCH ? 380 : 800, { additive: true }); scene.add(this.fxP.points); this.fxP.setScale(renderer.domElement.height);   // flames / embers (additive glow)
    this.ambient = new Ambient(this.meta.key, 320); if (!this.meta.city) scene.add(this.ambient.points);   // v197: no floating white specks (they looked like snow) in the city or in Jang

    // players
    this.remotes = new Map();
    const idx = players.findIndex((p) => p.id === localId);
    this.slot = Math.max(0, idx);
    const me = players[this.slot] || { name: 'Player', char: 0 };
    this.me = { body: newBody(), model: makeActor(me.char, me.zom, me.skin), name: me.name, char: me.char, skin: me.skin };   A.voiceFem.me = (me.skin | 0) === 10;   /* v823 */
    scene.add(this.me.model.group); this.me.model.group.rotation.order = 'YXZ';
    this.me.tag = null; if (!NO_TEXT) { this.me.tag = makeNameTag(me.name, CHARACTERS[me.char].color); this.me.tag.position.set(0, this.me.model.height + 0.7, 0); this.me.model.group.add(this.me.tag); }
    players.forEach((p, i) => { if (p.id !== localId) this.remotes.set(p.id, new Remote(p, scene)); });
    this.spawn(this.slot);
    setTimeout(() => { if (race === this) this.warmUp(); }, 1200);   // upload every vehicle / player model to the GPU now, not the first time somebody walks into view
    A.hurtMute.on = false; this.victory = 0; this.hopT = 0;
    this.buildProgress(); this.buildBoxes();
    document.body.classList.add('in-race'); document.body.classList.toggle('jang-mode', !!o.jang);
    $('hud-level').textContent = this.meta.name;
    $('hud').classList.remove('hidden');
    $('hud-hint').classList.remove('fade'); this.hintT = 8;
    this.setShadows(Q.shadows);
    if (Q.weak && !Q.told2 && !Q.pretty) { Q.told2 = true; setTimeout(() => { try { this.toast && this.toast('Low-end PC mode: lighter graphics for smooth play (GFX button in the menu to change)', 4); } catch { /* noop */ } }, 3000); }   // v658
    A.setInGame(true);
    if (this.meta.city) { A.stopMusic(); A.cityAmbience(true); } else A.startMusic(levelIdx);
    A.duckMusic(false);
    this.pos = this.me.body;
  }
  setShadows(on) { this.sun.castShadow = on; }

  spawnPoint(slot) { if (this.meta.city && this.me) { const h = homeSpawn(this.me.char); return [h.x, 0.2, h.z, h.yaw]; } return [(slot - 1.5) * 3.6, 0, this.info.spawn.z, Math.PI]; }   // the city: you start (and respawn) at your own home
  spawn(slot) {
    const [x, y, z, yw] = this.spawnPoint(slot);
    respawn(this.me.body, x, y + 0.02, z, yw); if (this.meta.city) this.camYaw = yw - Math.PI;
    this.cpCur = null; this.cpIdx = 0;
  }
  buildProgress() {
    const tr = document.querySelector('#hud-progress .track');
    tr.querySelectorAll('.dot').forEach((d) => d.remove());
    this.dots = new Map();
    const mk = (p, me) => {
      const d = document.createElement('div'); d.className = 'dot' + (me ? ' me' : ''); d.style.background = CHARACTERS[p.char].color;
      d.innerHTML = `<em>${p.name.replace(/[<>&]/g, '')}</em>`; tr.appendChild(d); this.dots.set(p.id, d);
    };
    this.players.forEach((p) => mk(p, p.id === this.localId));
  }

  now() { return this.multi ? app.net.now() : performance.now(); }
  /* v787 PUBG-style camera sensitivity: each view has its own speed (Settings > Sensitivity): no scope (TPP), iron-sight aim, red dot, 2x ... 8x. 100% = the speed Jang always had for that zoom. */
  senseKey() {
    if (!this.scoped) return 'ns';
    if (this.acog) { const kd = this._adsK || ''; return this.adsFov(this.weapon) <= 16 ? 's4' : (kd === 'ak' || kd === 'ak49' || kd === 'm4') ? 'rd' : 'aim'; }
    return ['s2', 's3', 's4', 's6', 's8'][this.scopeLvl || 0] || 's2';
  }
  senseK() { const v = OPT.sk && +OPT.sk[this.senseKey()]; return v > 0 ? clamp(v / 100, 0.2, 3) : 1; }
  look(dx, dy) {
    const zk = this.scoped ? clamp((this.acog ? this.adsFov(this.weapon) : SCOPE_FOV[this.scopeLvl || 0]) / 62, 0.07, 0.6) : 1; const sk = (this.scoped ? (OPT.ss || 1) : 1) * this.senseK(); this.camYaw -= dx * 0.0024 * zk * sk * (OPT.sx || 1); this.camPitch = clamp(this.camPitch + dy * 0.0021 * zk * sk * (OPT.sy || 0.6), -0.8, this.pmax()); if (!this.paxMode || Math.abs(dx) + Math.abs(dy) > 3) this.lookT = this.paxMode ? 2.0 : this.jang && this.drive ? 3.2 : 1.6;   /* v280: a passenger sees the driver's view; dragging detaches the camera to look around, 2 s after he lets go it eases back */
  }

  update(dt) {
    const b = this.me.body, w = this.world;
    this.levelTime = (this.now() - this.t0) / 1000;
    const lt = this.levelTime;
    if (this.meta.city) { this.feedTraffic(); this.netWorld(dt); }
    w.update(lt, dt);
    w.carry(b);
    if (b.yawOff) { b.yaw += b.yawOff; b.yawOff = 0; }

    // ---- countdown display
    if (lt < 0) {
      const n = Math.ceil(-lt);
      if (n !== this.lastCount && n <= 3 && !this.meta.city) { this.lastCount = n; this.count(String(n)); A.sfx.tick(); }
    } else if (this.phase === 'countdown') {
      this.phase = 'race'; if (!this.meta.city) { this.count('GO!'); A.sfx.go(); } this.lastCount = 0;
      if (this.multi) setTimeout(() => { if (race === this && !this.over) this.toast(IS_TOUCH ? 'Tap BAT to bonk rivals!' : 'Press B or click to swing the BAT!'); }, 1400);
      if (this.cars.length) setTimeout(() => { if (race === this && !this.over && !this.drive) this.toast('\uD83D\uDE97 Follow the CAR STATION signs to drive!'); }, this.multi ? 4200 : 1600);
    }

    // ---- input -> physics
    const canMove = lt >= 0 && !this.over && !this.jack && !(this.mission && this.mission.freeze) && !(this.bigMapOpen && !this.jang);   // v236: in Jang the map does NOT stop you (PUBG)
    let fw = 0, rt = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fw++; if (keys.has('KeyS') || keys.has('ArrowDown')) fw--;
    if (keys.has('KeyD') || keys.has('ArrowRight')) rt++; if (keys.has('KeyA') || keys.has('ArrowLeft')) rt--;
    if (this.jang) this.leanWant = keys.has('KeyQ') ? -1 : keys.has('KeyE') ? 1 : (this.leanTouch || 0);   // v224: Jang: Q / E peek left / right (PUBG); the city keeps Q/E as camera turn
    else { if (keys.has('KeyQ')) this.camYaw += 1.9 * dt; if (keys.has('KeyE')) this.camYaw -= 1.9 * dt; }
    if (touch.x || touch.y) { rt += touch.x; fw += touch.y; }
    const sy = Math.sin(this.camYaw), cy = Math.cos(this.camYaw);
    let mx = -sy * fw + cy * rt, mz = -cy * fw - sy * rt;
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const inp = { mx: canMove ? mx : 0, mz: canMove ? mz : 0, jumpPressed: canMove && press.jump && !this.downed, jumpHeld: canMove && (keys.has('Space') || touch.jump), sprint: canMove && (keys.has('ShiftLeft') || keys.has('ShiftRight') || sprintLock), divePressed: canMove && press.dive && !this.meta.city && !this.downed };
    if (this.meta.city) {   // jog by default (faster than before), Shift sprints; on a phone: light push = walk, normal push = jog, push the stick to the edge = sprint
      const touchOn = !!(touch.x || touch.y);
      b.speedMul = touchOn ? (ml > 0.82 ? 1.65 : ml > 0.38 ? 1.3 : 0.5) : ((keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 1.65 : 1.3);
      { const cs1 = this.mission && this.mission.cs; if (cs1 && cs1.using) { if (!(b.speedMul > 1.6 && ml > 0.2)) b.speedMul = Math.min(b.speedMul, 0.62); } }   /* v516: sprinting no longer CANCELS the heal - it pauses (combatscene useTick) and continues when you slow down */   /* v432 (PUBG): you may walk slowly while healing; sprinting stops it */
    }
    if (this.meta.city) {
      if (this.crouch && press.jump && !this.downed) this.crouch = false;
      if (this.drive) this.crouch = false;
      if (this.drive) this.prone = false; if (this.downed) { this.prone = true; this.crouch = false; this.fireHeld = false; this.aiming = false; this.telescope = false; if (this.weapon) this.weapon = null; b.speedMul = 0.25; } else if (this.prone) { b.speedMul = 0.3; if (press.jump) this.prone = false; } else if (this.crouch) b.speedMul = 0.45; if (this.punchT > 0) b.speedMul = Math.min(b.speedMul, 0.5); { const cs = this.mission && this.mission.cs; if (cs && cs.on) { if (cs.using) b.speedMul *= 0.7; } }
      b.slopeOn = !!this.jang;   /* v519: speeds are back to the ORIGINAL (Shift = full sprint); only Jang hills slow you a little uphill */
      { const cs3 = this.mission && this.mission.cs; if (cs3 && cs3.boost > 0 && cs3.boostSpd) b.speedMul *= cs3.boostSpd(); }   /* v596 TOWER STAIRS: DOWN = a quick rope slide (about twice the jog), UP stays normal and a sprint (Shift / full stick / sprint lock) climbs about 32 % faster */ if (this._slide && !this.crouch && !this.prone && !this.downed && ml > 0.2 && !(this.mission && this.mission.cs && this.mission.cs.using)) b.speedMul = Math.max(b.speedMul, 2.5); else if (this._upSt && !this.downed && b.speedMul > 1.6) b.speedMul *= 1.32; { const cs4 = this.mission && this.mission.cs; if (cs4 && cs4.spec) { b.speedMul = 0; press.jump = false; this.stunReal = 0; this.crouch = false; } }   /* v541: a dead player who spectates cannot move the body at all (the stun timer was reset every 3.4 s, so the corpse kept twitching / sliding) */   /* v540: boost bar run-speed bonus */ if (false) b.speedMul *= 1;   /* v518 PUBG: Shift / the sprint lock is a real SPRINT (about 7.8 m/s vs a 5.1 m/s jog) */   /* v516 REAL PHYSICS (Jang): jog 12 m/s and sprint 15.5 m/s were 3x a real runner (and the run clip played at 3x speed = the 'skipping' look). Now jog ~5 m/s, sprint ~6.5 m/s, crouch ~1.8, prone ~1.2 */
    }
    press.jump = false; press.dive = false;

    // a bonk can never keep you down: stun is always <1 s, even while driving (stepBody is not run then) or after a long frame
    if (this.drive && b.stun > 0) b.stun = Math.max(0, b.stun - dt);
    { const cl = this.jang && this.mission && this.mission.cs; if (cl && cl.on && cl.bodyLocked && cl.bodyLocked()) { b.stun = Math.max(b.stun, 2); this.stunReal = 0; b.jumping = false; if (this.crouch) this.crouch = false; } }   /* v718: a DEAD player (or a spectator) stays locked: the 3.4 s stun safety below used to give the body back, so after dying in a team-up you kept running, jumping and shooting while your camera watched a teammate */
    if (b.stun > 0) { this.stunReal = (this.stunReal || 0) + dt; if (this.stunReal > 3.4) { b.stun = 0; b.immune = 0.8; this.stunReal = 0; } } else this.stunReal = 0;
    const steps = Math.max(1, Math.ceil(dt / (1 / 90))), sdt = dt / steps;
    let landed = false;
    w.nearPlayers = [b, ...[...this.remotes.values()]];
    const hanging = !!(this.mission && this.mission.cs && this.mission.cs.dropping);
    { const wb = this.me.body; wb.jumpMul = OPT.highJump ? 2.1 : 1; if (OPT.invincible && !this.jang) { wb.shield = 9; wb.stun = 0; this.hurt = 0; if (this.drive) this.drive.st.hp = 100; for (const c of this.cars) if (c.st.wreck) c.st.wreck = false; }
      if (!OPT.wanted && this.wanted && (this.wanted.stars || this.wanted.cars.length || this.wanted.foot.length)) this.wanted.reset(); }
    if (this.meta.city) this.weaponVoice();
    this.stepRolling(dt); if (this.meta.city) { this.updateCarFire(dt); this.updateTrafficFire(dt); this.updateCopFire(dt); this.fireSpread(dt); if (this.mission) this.mission.update(dt); if (this.wanted) { const wb = this.me.body, wd = this.drive ? this.drive.st : null; this.wanted.update(dt, wd ? wd.x : wb.x, wd ? wd.z : wb.z, wd); this.netCops(dt); } if (this.copGhosts) this.copGhosts.update(dt, (id) => { const r = this.remotes.get(id); return !r || this.ghost(r); }); }
    if (this.jang && !this.drive && !hanging && !this.zipR && !this.ladR) {   // v254: VAULT over a broken wall (PUBG): JUMP while running at one; nothing else can be climbed
      { const cR = this.mission && this.mission.cs, RV = cR && cR.reviving;   /* v255: reviving a teammate (PUBG): you kneel at his side, facing him, and cannot move until he is up */
        if (RV && RV.has && !cR.down) { const sx = Math.cos(RV.r || 0) * 0.85, sz = -Math.sin(RV.r || 0) * 0.85, k = Math.min(1, dt * 8); b.x += (RV.x + sx - b.x) * k; b.z += (RV.z + sz - b.z) * k; b.yaw = Math.atan2(-sx, -sz); b.vx = b.vz = 0; inp.mx = inp.mz = 0; inp.jumpPressed = false; this.fireHeld = false; this.crouch = false; } }
      const V = this.vlt;
      if (V) { V.t += dt; const k = Math.min(1, V.t / V.dur), e = k * k * (3 - 2 * k); b.x = V.x0 + (V.tx - V.x0) * e; b.z = V.z0 + (V.tz - V.z0) * e; b.y = V.y0 + (V.y1 - V.y0) * e + 4 * V.h * k * (1 - k); b.vx = b.vz = b.vy = 0; b.grounded = true; b.yaw = V.yaw; this.fireHeld = false; if (k >= 1) { b.y = V.y1; if (V.drop) b.grounded = false; this.vlt = null; b.vx = V.dx * 0.5; b.vz = V.dz * 0.5; } }
      else if (canMove && b.grounded && !this.over && b.stun <= 0 && !(this.mission && this.mission.cs && (this.mission.cs.down || this.mission.cs.dropping))) {
        const ml = Math.hypot(inp.mx, inp.mz), dx = ml > 0.2 ? inp.mx : Math.sin(b.yaw), dz = ml > 0.2 ? inp.mz : Math.cos(b.yaw), ox = b.x - CMB.x, oz = b.z - CMB.z, hgt = b.y;
        if (inp.jumpPressed) { const sp = vaultSpot(cmbLayout(), ox, oz, dx, dz, hgt);
          if (sp && inp.jumpPressed) { const y1 = sp.drop ? b.y : (sp.climb ? sp.top : cmbHt(sp.tx, sp.tz)) + 0.02; this.vlt = { drop: sp.drop, t: 0, dur: 1.25, x0: b.x, z0: b.z, y0: b.y, tx: CMB.x + sp.tx, tz: CMB.z + sp.tz, y1, h: Math.max(0.1, sp.top + 0.3 - (b.y + y1) / 2), yaw: Math.atan2(sp.dx || dx, sp.dz || dz), dx: sp.dx, dz: sp.dz }; this.crouch = false; inp.jumpPressed = false; }
        }   /* v871: no 'Press JUMP to vault over the wall / climb onto the bridge' hint any more - JUMP still vaults */
      }
    } else this.vlt = null;
    let J9 = this.jang && this.mission && this.mission.cs ? this.mission.cs.jet : null; if (!this.jang && this.wallet && this.wallet.hasJet && this.wallet.hasJet() && this.meta && this.meta.city) { if (!this.gjet) this.gjet = new GtaJet(this); J9 = this.gjet; }   /* v858: GTA city only: the jetpack bought in the store (separate object, never the Jang one) */
    if (J9) { J9.frame(dt, inp, b); if (J9.on) inp.jumpPressed = false; }   /* v637: the JETPACK (J / JET button): fuel, thrust and forward flight run inside the physics steps below */
    if (this.drive) { this.updateDrive(dt, canMove); b.events.length = 0; }
    else if (this.zipR) { b.events.length = 0; this.rideZip(dt, inp, b); }
    else if (this.ladR) { b.events.length = 0; this.rideLadder(dt, inp, b); }
    else if (hanging) { b.events.length = 0; this.mission.cs.stepDrop(dt, inp, b); }
    else if (this.jang && this.mission && this.mission.cs && this.mission.cs.glideCheck(b, inp, dt)) { b.events.length = 0; this.mission.cs.stepDrop(dt, inp, b); }   // v377: falling off a tower / roof: JUMP opens the flag PARAGLIDER
    else if (!this.vlt) {
    for (let i = 0; i < steps; i++) {
      if (J9 && (J9.on || J9.glide)) J9.pre(b, sdt, inp);
      stepBody(w, b, sdt, inp);
      inp.jumpPressed = false; inp.divePressed = false;
      if (b.events.length) { landed = this.events(b) || landed; b.events.length = 0; }
    // remember the last safe spot on the ground (city): if you ever fall out of the world (a hill, a cliff, a gap) you are put back there, not sent home
    if (this.meta.city && b.grounded && !this.drive && !(b.swim > 0.3) && b.stun <= 0 && this.world.terrain && b.y >= this.world.terrain(b.x, b.z) - 0.3 && b.y > this.world.waterY + 0.4) { const nT = performance.now(); if (nT - (this.safeAt || 0) > 400) { this.safeAt = nT; (this.safeHist = this.safeHist || []).push({ x: b.x, y: b.y, z: b.z }); if (this.safeHist.length > 6) this.safeHist.shift(); } }
    }
    }
    // hazards (once per frame)
    if (canMove && !this.drive) {
      const h = w.checkHazards(b, lt);
      if (h && knock(b, h.nx, h.nz, h.pow)) { A.sfx.hit(); this.particles.emit(b.x, b.y + 0.9, b.z, 26, { color: '#ffffff', speed: 5, up: 3, life: 0.5, size: 0.3 }); this.particles.emit(b.x, b.y + 0.9, b.z, 14, { color: '#ffd23f', speed: 7, up: 4, life: 0.4, size: 0.25 }); }
    }
    if (!this.drive && !this.meta.city) this.updateBat(dt, b);
    if (this.meta.city) { this.updatePunch(dt, b); this.updateWeapon(dt, b); this.updateJack(dt, b); this.updateSell(dt); this.updateShops(dt, b); }
    if (!this.meta.city) this.updatePowerups(dt, b);
    if (!this.drive) { this.softCollide(b); this.softCars(b, canMove); }
    if (this.jang && b.grounded && b.ground && b.ground.slide && !this.drive) { const g = b.ground, ax = (b.x - (g.x0 + g.x1) / 2) / (g.x1 - g.x0), az = (b.z - (g.z0 + g.z1) / 2) / (g.z1 - g.z0); if (g.sd && (g.sd[0] || g.sd[1])) { b.x += g.sd[0] * 6 * dt; b.z += g.sd[1] * 6 * dt; } else if (g.sd) { if (g.x1 - g.x0 < g.z1 - g.z0) b.x += (b.x >= (g.x0 + g.x1) / 2 ? 1 : -1) * 6 * dt; else b.z += (b.z >= (g.z0 + g.z1) / 2 ? 1 : -1) * 6 * dt; } else if (Math.abs(ax) > Math.abs(az)) b.x += Math.sign(ax || 1) * 6 * dt; else b.z += Math.sign(az || 1) * 6 * dt; if (!this._slT || performance.now() - this._slT > 4000) { this._slT = performance.now(); this.toast && this.toast('The roof is too steep - you slide off'); } }   // v336: a pitched roof (the ceiling plate under it) is not a floor: you slide off it
    this.checkpoints(b);
    if (!this.finished && lt >= 0 && b.z < this.info.finishZ && b.y > this.info.finishY - 3 && Math.abs(b.x) < 16) this.onLocalFinish();

    // footsteps
    if (this.meta.city) {   // water sounds: lapping + strokes while swimming, climbing out, and the sea on the shore
      const swm = b.swim > 0.3 && !this.drive, spd = Math.hypot(b.vx, b.vz); A.swimSet(swm, spd);
      if (swm) { this.strokeT = (this.strokeT || 0) + dt * (spd > 0.6 ? 1 : 0.35); if (this.strokeT > 0.95) { this.strokeT = 0; A.sfx.stroke(spd > 0.6 ? 1 : 0.5); } }
      if (this.wasSwim && !swm && !this.drive) A.sfx.splashOut(); this.wasSwim = swm;
      this.seaT = (this.seaT || 0) - dt; if (this.seaT <= 0) { this.seaT = 0.3; A.seaSet(this.seaProx(b.x, b.z)); }
    }
    if (this._slide && !this.drive) { this.stepDist = 0; this._slT = (this._slT || 0) - dt; if (this._slT <= 0 && Math.hypot(b.vx, b.vz) > 3) { this._slT = 0.42; try { A.sfx.swing(false); } catch (e) { /* noop */ } } }   /* v596: no footsteps on the way down, a rope-slide whoosh */
    else if (b.grounded && !b.stun && !this.drive && !(b.swim > 0.3)) {
      this.stepDist += Math.hypot(b.vx, b.vz) * dt;
      const sp0 = Math.hypot(b.vx, b.vz), jw = this.jang && sp0 > 0.8 && sp0 <= 3;   /* v687 (Jang): my own WALKING steps are heard too (quieter than running, quieter still crouched / lying), like everybody else's */
      if (this.stepDist > (jw ? 1.15 : 2.4)) { this.stepDist = 0; if (jw) { A.stepAt(cmbSurface(b.x - CMB.x, b.z - CMB.z), (0.22 + Math.random() * 0.08) * (this.prone ? 0.35 : this.crouch ? 0.6 : 1)); } else if (sp0 > 3) { if (this.jang) A.stepAt(cmbSurface(b.x - CMB.x, b.z - CMB.z), (0.35 + Math.random() * 0.15) * (this.prone ? 0.35 : this.crouch ? 0.6 : 1)); else A.sfx.step(b.x > -232 && b.x < -98 && b.z > 489 && b.z < 552 ? 'w' : b.y > 0.45 ? 'g' : 'c'); this.particles.emit(b.x, b.y + 0.05, b.z, 2, { color: '#ffffff', speed: 0.8, up: 0.8, life: 0.35, size: 0.22, gravity: 1 }); } }
    }

    // ---- local model
    const m = this.me.model, g = m.group;
    const swimK = b.swim > 0.3 ? clamp((b.swim - 0.3) / 0.4, 0, 1) : 0;
    if (this.drive) this.seatModel(g, this.drive, this.paxMode, this.paxSeat | 0);
    else { g.position.set(b.x, b.y - (swimK > 0 ? 0.4 * swimK : 0) + this.footLift(b), b.z); g.rotation.y = (this._stK > 0.01 && this._stYaw !== undefined ? this._stYaw : b.yaw) + (this.ladR ? Math.PI : 0); g.rotation.x = 0; g.scale.setScalar(1); }   /* v527: on stairs the body keeps facing UP the steps (hands on the flight) - only the camera turns */   /* v503: Haris's Climbing_Ladder clip is authored facing the other way */   // swimming: the body lies IN the water
    const onSt = this.jangStairs(b, dt); this.stairMode(b, dt);
    { const sp9 = Math.hypot(b.vx, b.vz); if (onSt && sp9 > 0.8) { const ty = Math.atan2(b.vx, b.vz); if (this._stYaw === undefined || this._stK < 0.05) this._stYaw = ty; else { let d = ty - this._stYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this._stYaw += d * Math.min(1, dt * 8); } this._stK = 1; } else this._stK = Math.max(0, (this._stK || 0) - dt * 3); }
    { const cs0 = this.mission && this.mission.cs; A.hurtMute.on = !!(this.over || this.finished || this.victory > 0 || (cs0 && (cs0.over || (cs0.dropping && cs0.drop && cs0.drop.ph === 'plane')))); }
    const cs9 = this.mission && this.mission.cs, lk9 = cs9 && cs9.lieSelf ? cs9.lieSelf(dt) : 0;   /* v595: being revived = lying on the back beside the kneeling teammate */
    m.update(dt, { pick: this.pickT > 0 ? Math.min(1, 1 - this.pickT / 0.85) : 0, ghillie: !!((this.prone || this.crouch) && this.mission && this.mission.cs && this.mission.cs.inGrass(b.x - CMB.x, b.z - CMB.z, this.prone ? 2 : 1)), ladder: !!this.ladR, ladslide: !!(this.ladR && this.ladR.slide), ladv: this.ladR ? (this.ladR.slide ? 0 : this.ladR.v * (this.ladR.fast ? 3.2 : 2)) : 0, stairs: onSt, ...(this.vlt ? { vault: true, zp: this.vlt.t / this.vlt.dur } : null), peek: this.leanV || 0, ...(this.mission && this.mission.cs && (this.mission.cs.deadT > 0 || this.mission.cs.spec) ? { zpose: ['dieF', 'dieB', 'dieR', 'dieL'][this.mission.cs.deaths & 3], zp: this.mission.cs.dieP !== undefined ? this.mission.cs.dieP : this.mission.cs.down || this.mission.cs.deadT > 100 || this.mission.cs.deadT <= 0 ? 1 : Math.max(0, Math.min(1, (4 - this.mission.cs.deadT) / 2.4)) } : null), jet: !!(cs9 && cs9.jet && cs9.jet.on) || !!(!this.jang && this.gjet && this.gjet.on), skydive: this.zipR ? 2 : this.mission && this.mission.cs && this.mission.cs.dropPose < 3 ? this.mission.cs.dropPose | 0 : 0, swim: !this.drive && swimK > 0, seated: !!this.drive || !!(this.mission && this.mission.cs && this.mission.cs.dropPose === 3), pax: !!(this.drive && this.paxMode) || !!(!this.drive && this.mission && this.mission.cs && this.mission.cs.dropPose === 3), bike: !!(this.drive && this.drive.mesh.userData.bike), ...(this.jang && this.drive && !this.paxMode && this.drive.mesh.userData.bike ? { ride: this.rideIn(dt, this.drive) } : null), honk: !!(this.drive && !this.paxMode && this.honkAnim > 0), speed: this.drive ? 0 : Math.hypot(b.vx, b.vz), faceCam: !!this.faceCam, mvF: this.faceCam ? (b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw)) / (Math.hypot(b.vx, b.vz) || 1) : 1, mvR: this.faceCam ? (-b.vx * Math.cos(b.yaw) + b.vz * Math.sin(b.yaw)) / (Math.hypot(b.vx, b.vz) || 1) : 0, reload: this.reloadT > 0 && this.reloadTot ? Math.max(0.001, 1 - this.reloadT / this.reloadTot) : 0, grounded: this.drive || swimK > 0 ? true : (b.grounded && !this.hang), vy: this.drive ? 0 : b.vy, stun: this.drive ? 0 : b.stun, dive: this.drive ? 0 : b.dive, celebrate: this.finished || (this.over && this.winnerSelf) || this.victory > 0, swing: this.swingT, shield: b.shield > 0, leader: this.leaderId === this.localId, mega: this.swingMega && this.swingT > 0, landed, crouch: this.crouch && !this.drive, prone: this.prone && !this.drive, down: this.downed, weapon: (this.drive && !(this.paxMode && isGun(this.weapon))) || (this.weapon === 'grenade' && this.nadeRel) || this.healing() || this.pouring() || this.flaring() ? null : this.weapon, pour: this.pouring(), flare: this.flaring(), ...(this.healing() ? { heal: this.mission.cs.using ? HEALK[this.mission.cs.using.k] || 0 : 2, kneel: !this.mission.cs.using, healT: this.mission.cs.using ? this.mission.cs.using.t : (this.mission.cs.reviving.rv || 0) } : null), nade: this.nadeT > 0 ? this.nadeT : 0, nadeToss: this.nadeToss | 0, aiming: this.aimOn && !this.drive, shooting: this.shootT > 0 && !this.drive, kick: this.shootT > 0.43 ? (this.shootT - 0.43) / 0.12 : 0, aimElev: Math.atan(((NO_TEXT ? 0.17 : 0.34) - this.camPitch) * 0.9), punch: this.drive ? 0 : this.punchT, kick: this.kickK, ...(lk9 > 0.02 ? { zpose: 'dieL', zp: Math.min(1, lk9) } : null), ...this.phoneAnim() });
    this.pourFx(m);
    if (cs9 && cs9.jet) cs9.jet.post(dt, b, g, inp, m);   if (!this.jang && this.gjet && this.wallet.hasJet()) this.gjet.post(dt, b, g, inp, m);   /* v858 GTA */   /* v637: pack on the back, flames, smoke, roar, fuel bar */
    { const tl = cs9 && cs9.dropping && cs9.drop && cs9.dropPose === 1 ? cs9.drop.tilt || 0 : 0, ln = cs9 && cs9.dropping && cs9.drop && cs9.dropPose === 2 && cs9.drop.ph === 'chute' ? cs9.drop.lean || 0 : 0;   /* v630: DIVE in free fall: the whole falling soldier tips head-down towards the ground (his belly-down clip pitched forward) */   /* v731: under the parafoil the soldier hangs from the harness and LEANS into the turn with the wing */
      if (tl > 0.002 || Math.abs(ln) > 0.002) { if (!this._tiltOn) { this._tiltOn = true; this._tiltOrd = g.rotation.order; } g.rotation.order = 'YXZ'; g.rotation.x = tl; g.rotation.z = ln; } else if (this._tiltOn) { this._tiltOn = false; g.rotation.x = 0; g.rotation.z = 0; g.rotation.order = this._tiltOrd || 'XYZ'; } }
    if (cs9 && cs9.lieFix && (lk9 > 0.02 || cs9.deadT > 0) && !this.drive) { if (lk9 > 0.02 && cs9.selfLieY !== undefined) g.rotation.y = cs9.selfLieY; cs9.lieFix(m, b.x, b.z); }   /* v595: a lying body (death or revive) is centred on the spot where he fell, never hovering or sunk into a wall */
    this.tagScale(this.me.tag, g.position, 0.85);

    // ---- remotes
    if (this.multi) {
      this.leaderId = this.findLeader();
      for (const r of this.remotes.values()) {
        r.leader = r.id === this.leaderId; r.update(r.snaps.length ? r.renderTime() : 0, dt); this.tagScale(r.tag, r.model.group.position, 1); this.pourFx(r.model);
        if ((r.flags & 64) && Math.random() < 0.6) this.particles.emit(r.x, r.y + 0.3, r.z, 1, { color: '#5fc2ff', speed: 1, up: 0.5, life: 0.35, size: 0.35 });
      }
      this.sendT += dt;
      if (this.sendT >= 0.033) this.sendSnap();
    }

    this.updateCars(dt, canMove);
    this.phoneTick();
    if (this.nav && !this.over) { this.nav.t += dt; if (this.nav.t > 1.2) this.navUpdate(); }


    if (this.minimap) { const bb = this.me.body, drv = this.drive ? this.drive.st : null, px = drv ? drv.x : bb.x, pz = drv ? drv.z : bb.z, hd = Number.isFinite(this.camYaw) ? this.camYaw + Math.PI : bb.yaw;
      if (this.bigMapOpen && (!this.jang || (this._bmT = (this._bmT || 0) + dt) > 0.1)) { this._bmT = 0; this.drawBigMap(); }   // v481 Jang: the open map is redrawn 10 times a second, not every frame
      this.minimap.jangView = !!this.jang; if (this.minimap.tick(dt, this.jang && IS_TOUCH ? 0.085 : 0.033)) this.minimap.draw({ x: px, z: pz, head: hd }, { x: px, z: pz, yaw: drv ? drv.yaw : bb.yaw }, this.mapDots(), -1, this.mission && this.mission.marks(), this.mission && this.mission.route(), this.wanted && this.wanted.mapInfo()); }   // v481: the dot list is only built when the map is really redrawn; on phones in Jang the small map is redrawn 12 times a second instead of 30
    if (this.peds && !this.jang) this.peds.update(dt, Math.max(0, this.levelTime) + 60 + (this.multi && !this.simHost ? this.pedOff || 0 : 0), this.camera.position, this.cars.map((c) => c.st).concat(this.info.trafficList || [], this.multi ? [...this.remotes.values()].filter((r) => r.vcar).map((r) => r.vcar.st) : []), this.drive ? null : this.me.body, (p, sp) => { A.sfx.thud(Math.min(1, 0.5 + sp * 0.05)); A.crashSfx(Math.min(10, 2 + sp * 0.3)); if (sp > 5 && this.meta.city) this.crime('run', p.x, p.z); this.particles.emit(p.x, 1, p.z, 8, { color: '#ffd9a0', speed: 3, up: 2, life: 0.4, size: 0.2 }); }, { sit: this.crouch, hitMe: (p) => this.pedHitMe(p), hitOther: (p, o) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; app.net.send({ t: 'ph', to: o.id, nx: +(dx / d).toFixed(3), nz: +(dz / d).toFixed(3) }); } });
    if (this.peds && !this.drive && !this.over) this.peds.pushOut(this.me.body);
    this.updateCamera(dt);
    this.updateLights();
    this.water.material.uniforms.time.value = performance.now() / 1000;
    this.water.position.x = this.camera.position.x; this.water.position.z = this.camera.position.z;
    this.sky.position.copy(this.camera.position);
    this.scenery.update(lt, this.camera.position);
    this.ambient.update(performance.now() / 1000, this.camera.position);
    this.particles.update(dt); this.fxP.update(dt);
    this.hud(dt); this.hurtTick(dt); this.xhairTick(dt);
  }

  events(b) {
    let landed = false;
    for (const e of b.events) {
      if (e === 'jump') { this.particles.emit(b.x, b.y + 0.05, b.z, 5, { color: '#ffffff', speed: 1.5, up: 1, life: 0.35, size: 0.25, gravity: 2 }); }
      else if (e === 'land') { A.sfx.land(b.landSpeed); landed = true; { const cs = this.jang && this.mission && this.mission.cs; if (cs && cs.on && !cs.dropping && !this.drive && b.landSpeed > 6 && cs.hp > 0 && cs.deadT <= 0) { const fh = b.landSpeed * b.landSpeed / (2 * P.G), dm = Math.round(Math.min(100, (fh - 3) * 7 / 3)); if (dm >= 1) { cs.hurt(dm); this.toast && this.toast('FELL ' + fh.toFixed(1) + ' m  -  ' + dm + ' DAMAGE', 2); } } } /* v247: a fall from a roof hurts (PUBG): about 20 from 7 m */ this.particles.emit(b.x, b.y + 0.05, b.z, Math.min(14, 5 + b.landSpeed * 0.4), { color: '#ffffff', speed: 2.4, up: 1.4, life: 0.45, size: 0.3, gravity: 3 }); }
      else if (e === 'bounce') { A.sfx.bounce(); landed = true; this.particles.emit(b.x, b.y + 0.1, b.z, 18, { rainbow: true, speed: 3, up: 2, life: 0.6, size: 0.3 }); }
      else if (e === 'dive') A.sfx.dive();
      else if (e === 'splash') {
        A.sfx.splash();
        const pool = b.swim > 0 && b.waterSurf, v = VIS[this.meta.key]; const col = pool ? '#ffffff' : v.water === 'lava' ? '#ff9a2a' : v.water === 'grid' ? '#d11cff' : '#bfeaff';
        this.particles.emit(b.x, (pool ? b.waterSurf : this.world.waterY) + 0.2, b.z, pool ? 34 : 40, { color: col, speed: 4, up: pool ? 6 : 9, life: 0.9, size: 0.45, gravity: 16, spread: 0.6 });
      } else if (e === 'stroke') { this.particles.emit(b.x, b.waterSurf + 0.1, b.z, 10, { color: '#ffffff', speed: 2, up: 3, life: 0.6, size: 0.3, gravity: 10 }); } else if (e === 'fell') this.onFell();
    }
    return landed;
  }

  // ================= swimming pool fx + cars =================
  // seats in a vehicle (driver included): bike 2, rickshaw 2, truck 2, tractor 1, every car 4
  seatCap(c) { const ud = c.mesh.userData; if (ud.bike) return ud.cap || 2; const v = cityVeh(c.st.id), m = v && v.model; return m === 'tractor' ? 1 : m === 'civic' ? 4 : m === 'jeep' ? 4 : m ? 2 : 4; }   // v302: the Civic carries 5 like the real car (driver + 4)
  rideIn(dt, c) {   /* v617 (Jang): what the bike is doing, for the rider's body: bars angle (right +), bike lean (right +), speeding up (+) / braking (-), speed */
    const st = c.st, u = c.mesh.userData, sp = st.speed || 0, a = this._rsp === undefined ? 0 : (sp - this._rsp) / Math.max(dt, 1e-3); this._rsp = sp;
    this._ra = (this._ra || 0) + (Math.max(-12, Math.min(12, a)) - (this._ra || 0)) * Math.min(1, dt * 6);
    return { s: (st.steer || 0) * Math.min(0.5, 14 / Math.max(1, sp * sp) + 0.04), r: u.roll || 0, a: this._ra, v: Math.abs(sp) };
  }
  /* v631 (Jang): VEHICLES FOLLOW THE GROUND. The old body only pitched with the slope under its centre (no side tilt, nothing for the four wheels), so a car parked on a hillside sank its uphill wheels into the grass. Now the ground is read under the four wheel positions: the body pitches AND rolls to the slope and is lifted until every wheel touches (never below); the driver / passengers are lifted by the same amount (st.vlift). */
  fitCar(c, dt) {
    const st = c.st, m = c.mesh, T = this.info && this.info.track && this.info.track.terrain, ud = m.userData; if (!T || (st.id >= 30 && st.id <= 32) || st.sunk || !m.visible) { st.vlift = 0; return; }
    const cp = this.camera.position; if ((st.x - cp.x) ** 2 + (st.z - cp.z) ** 2 > 90 * 90) { st.vlift = 0; return; }
    const bike = !!ud.bike, hl = Math.max(0.9, (st.hl || 2.2) * 0.85), hw = bike ? 0 : Math.max(0.5, (st.hw || 0.9) * 0.9), sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);
    const at = (lat, fw) => { const x = st.x + cy * lat + sy * fw, z = st.z - sy * lat + cy * fw; return T(x, z, st.y + 1); };
    const hFL = at(-hw, hl), hFR = at(hw, hl), hBL = at(-hw, -hl), hBR = at(hw, -hl);
    if (!st.air) {
      const pT = Math.atan(((hFL + hFR) / 2 - (hBL + hBR) / 2) / (2 * hl)), rT = bike ? 0 : Math.atan(((hFR + hBR) / 2 - (hFL + hBL) / 2) / (2 * hw));
      const k = Math.min(1, dt * 9); st.fitP = (st.fitP || 0) + (pT - (st.fitP || 0)) * k; st.fitR = (st.fitR || 0) + (rT - (st.fitR || 0)) * k;
      m.rotation.x += (st.pitch || 0) - st.fitP; m.rotation.z += st.fitR;
    }
    let lift = 0; const v = new THREE.Vector3();
    for (const [lat, fw, h] of [[-hw, hl, hFL], [hw, hl, hFR], [-hw, -hl, hBL], [hw, -hl, hBR]]) { v.set(lat, 0, fw).applyEuler(m.rotation); lift = Math.max(lift, h - (m.position.y + v.y)); }
    st.vlift = Math.max(lift, (st.vlift || 0) - dt * 1.5); st.vlift = Math.min(st.vlift, 1.2); m.position.y += st.vlift;
  }
  squadVehMesh(id) { try { const mesh = buildCarMesh(id, IS_TOUCH); if (id === 33) addJangJeepPhoto(mesh); mesh.rotation.order = 'YXZ'; this.scene.add(mesh); const bh = bodyHalf(mesh), st = newCar(id, 0, 0, 0); if (bh) { st.hl = Math.max(st.hl || 0, bh.hl - 0.03); st.hw = Math.max(st.hw || 0, bh.hw - 0.03); } st.driver = -1; st.heavy = true; return { mesh, st }; } catch (e) { return null; } }   // v859: the squad vehicle has a real solid size and is solid for the vehicle YOU drive; v854: a squad jeep / bike drawn by the combat scene
  squadVehNear(b) {   // v859: an EMPTY squad jeep / bike close to me (nobody sits on it; solo, solo+AI and online team matches: online the server is told with csvt)
    const cs = this.mission && this.mission.cs; if (!this.jang || !cs || !cs.sim || !cs.sim.sv || !cs.sim.sqTake || b.stun > 0 || b.swim > 0.3) return null;
    let best = null, bd = 4.6; for (const v of cs.sim.sv) { if (v.seats ? v.seats.some(Boolean) : v.occ) continue; const d = Math.hypot(CMB.x + v.x - b.x, CMB.z + v.z - b.z); if (d < bd && Math.abs(b.y - v.y) < 3.5) { bd = d; best = v; } } return best; }
  squadVehPick(b) { const v = this.squadVehNear(b); if (!v) return null; const o = this.mission.cs.svm && this.mission.cs.svm.get(v.id); return { k: v.k, mesh: o && o.mesh, st: o && o.st ? o.st : { x: CMB.x + v.x, y: v.y, z: CMB.z + v.z } }; }   // v860: what the RIDE sign needs (kind, mesh, position) - the sim's own vehicle object is left untouched
  takeSquadVeh(b) {   // v859: climb onto an empty squad vehicle: it becomes a normal vehicle of mine (same model, same top speed as the map ones)
    const v = this.squadVehNear(b); if (!v) return null; const cs = this.mission.cs, t = cs.sim.sqTake(v.id); if (!t) return null;
    const id = t.k === 'jeep' ? 33 : 36, x = CMB.x + t.x, z = CMB.z + t.z, y = t.y, o = cs.svm && cs.svm.get(v.id); if (o) o.mesh.visible = false;
    const mesh = buildCarMesh(id, IS_TOUCH); if (id === 33) addJangJeepPhoto(mesh); const bh = bodyHalf(mesh); mesh.rotation.order = 'YXZ'; mesh.position.set(x, y, z); mesh.rotation.y = t.yaw; this.scene.add(mesh);
    const st = newCar(id, x, z, t.yaw); if (bh) { st.hl = Math.max(st.hl || 0, bh.hl - 0.03); st.hw = Math.max(st.hw || 0, bh.hw - 0.03); } st.jang = true; st.topCap = ({ 33: 26.5, 36: 29.5 })[id]; st.y = y;
    const car = { st, mesh }; this.cars.push(car); return car; }
  svStates() { const cs = this.mission && this.mission.cs, m = cs && cs.svm, r = []; if (m) for (const o of m.values()) if (o.mesh.visible) r.push(o.st); return r; }   // v859: the AI squad jeeps / bikes as solid obstacles for the vehicle you drive (you used to drive straight through them)
  squadVehAnim(o, dt) { animateCar(o.mesh, o.st, dt); }
  seatModel(g, car, pax, pseat = 0) { this._seatModel(g, car, pax, pseat); if (car.st.vlift) g.position.y += car.st.vlift; }
  _seatModel(g, car, pax, pseat = 0) {
    const st = car.st, ud = car.mesh.userData, seat = ud.seat;
    if (ud.bike) {   // a motorbike: the rider straddles it and leans with it (about the road line)
      const roll = ud.roll || 0, h = ud.seatY + (pax ? 0.04 : 0), f = pax && ud.seatPx ? ud.seatPx[Math.min(pseat | 0, ud.seatPx.length - 1)] : ud.seatF - (pax ? 0.62 : 0), sy = Math.sin(st.yaw), cy = Math.cos(st.yaw), lat = -h * Math.sin(roll);
      g.rotation.order = 'YXZ'; g.position.set(st.x + sy * f + cy * lat, st.y + h * Math.cos(roll) - 0.02, st.z + cy * f - sy * lat); g.rotation.set(0, st.yaw, roll); g.scale.setScalar(1); return;
    }
    if (ud.hero) { // a real driver: right-hand-drive seat of the hero car
      let f = ud.seatF, r = ud.seatR; const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);
      if (pax) {
        const v = cityVeh(st.id), cap = this.seatCap(car);
        if (v && v.model === 'rick') { f = -0.7; r = 0; }                                  // the passenger bench at the back
        else if (pseat === 0 || cap <= 2) r = -ud.seatR;                                   // front passenger seat
        else { f = ud.seatF - 1.0; r = pseat === 3 ? 0 : (pseat === 1 ? 1 : -1) * Math.max(0.4, ud.seatR); } // rear seats
      }
      g.position.set(st.x + sy * f - cy * r, st.y + ud.seatY, st.z + cy * f + sy * r); g.rotation.set(0, st.yaw, 0); g.scale.setScalar((cityVeh(st.id) || {}).model === 'civic' ? 0.0001 : (ud.seatS || 1)); return;   /* v279: nobody is drawn inside the Civic (the driver used to poke out through the roof / door); walking out sets the scale back to 1 */
    }
    { const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw); let f = seat.z, r = 0; if (pax) { if (pseat === 0 || this.seatCap(car) <= 2) r = -0.4; else { f -= 1.0; r = pseat === 3 ? 0 : pseat === 1 ? 0.4 : -0.4; } }
      g.position.set(st.x + sy * f - cy * r, st.y + seat.y, st.z + cy * f + sy * r); g.rotation.y = st.yaw; g.rotation.x = 0; g.scale.setScalar(0.8); }
  }
  // a patrol car that the police are driving can be stolen like any car (GTA V): one of the city's police cars is moved there and you get in it
  stealCop(cc) {
    const c = this.cars.find((q) => q.st.id === 15 && !q.st.wreck && q.st.driver === -1 && q !== this.drive) || this.cars.find((q) => q.mesh.userData.hero && !(cityVeh(q.st.id) || {}).boat && q.st.driver === -1 && !q.st.wreck && q !== this.drive); if (!c) return false;
    const s = c.st; s.x = cc.x; s.z = cc.z; s.y = this.info.track.terrain ? this.info.track.terrain(cc.x, cc.z) : 0; s.yaw = cc.yaw || 0; s.vx = s.vz = s.speed = 0; s.hp = 100; s.parked = true; s.driver = -1; s.wreck = false; s.dmg = undefined;
    if (c.mesh.userData.hero) c.mesh.userData.hero.repair();
    this.wanted.takeCar(cc); this.crime('jack', s.x, s.z); this.toggleCar(); return true;
  }
  nearestFreeCar(b) { // any vehicle that is not taken can be driven
    if (b.stun > 0 || (b.y > 1.5 && !this.world.terrain)) return null;
    const swimming = b.swim > 0.3; let best = null, bd = 4.6;
    for (const c of this.cars) { if (c.st.wreck) continue; if (c.st.mcar && this.mission && this.mission.mission === 'snipe' && this.mission.phase !== 'idle' && c !== this.mission.myCar) continue; const taken = c.st.driver !== -1 && c !== this.drive; if (taken && !(NO_TEXT && this.multi) && !(this.mateCars && this.mateCars.has(this.cars.indexOf(c)))) continue; if (Math.abs(b.y - c.st.y) > 3.5) continue; const cv = cityVeh(c.st.id), boat = !!(cv && cv.boat); if (swimming && !boat) continue;
      let d; if (boat) { const L = (STYLE_GEO[cv.style].L / 2) * 0.8, fx = Math.sin(c.st.yaw), fz = Math.cos(c.st.yaw), t = Math.max(-L, Math.min(L, (b.x - c.st.x) * fx + (b.z - c.st.z) * fz)); d = Math.hypot(b.x - (c.st.x + fx * t), b.z - (c.st.z + fz * t)) - STYLE_GEO[cv.style].w * 0.3; } else d = Math.hypot(b.x - c.st.x, b.z - c.st.z); d += taken ? 0.8 : 0; if (d < bd) { bd = d; best = c; } }
    return best;
  }
  spotFree(x, z, except) { // somewhere a person can stand: not inside a building and not inside another car
    for (const q of this.info.track && this.info.track.boxes || []) if (x > q.x0 - 0.5 && x < q.x1 + 0.5 && z > q.z0 - 0.5 && z < q.z1 + 0.5) return false;
    for (const c of this.cars) { if (c === except) continue; const dx = x - c.st.x, dz = z - c.st.z, fx = Math.sin(c.st.yaw), fz = Math.cos(c.st.yaw), a = dx * fx + dz * fz, r = -dx * fz + dz * fx; if (Math.abs(a) < (c.st.hl || 2.2) + 0.45 && Math.abs(r) < (c.st.hw || 1) + 0.45) return false; }
    return true;
  }
  // shared police: my police go out to the other players (about 8 times a second while I have any), theirs come in as ghosts
  netCops(dt) {
    const w = this.wanted; if (!this.multi || !w) return;
    this.copT = (this.copT || 0) + dt; const any = w.stars > 0 || w.cars.length > 0 || w.foot.length > 0;
    if (this.copT < 0.125 || (!any && !this.copSent)) return; this.copT = 0; this.copSent = any;
    app.net.send({ t: 'pc', ...copSnapshot(w) });
  }
  onCops(m) { if (!this.copGhosts) this.copGhosts = new CopGhosts(this.scene, (x, z) => (this.info.track && this.info.track.terrain ? this.info.track.terrain(x, z) : 0)); this.copGhosts.onMsg(m); }
  // I hit another player's police: show it, make MY police come (that is the law), and tell the owner so the officer really drops on their screen
  hitGhostCop(h, dmg, melee, blast) {
    try { this.particles.emit(h.x, 1.2, h.z, 8, { color: h.k === 'c' ? '#ffd23f' : '#ff5a4a', speed: 3, up: 2, life: 0.3, size: 0.2 }); if (h.k === 'f') A.voice.grunt(0.8); } catch { /* noop */ }
    if (this.wanted) this.wanted.crime(h.k === 'c' ? 'car' : 'copHit', h.x, h.z);
    const n = performance.now(); this._phAt = this._phAt || {}; const key = h.id + ':' + h.k + h.n; if (!blast && n - (this._phAt[key] || 0) < 90) return; this._phAt[key] = n;
    if (app.net) app.net.send({ t: 'ph', to: h.id, k: h.k, n: h.n, d: +dmg.toFixed(2) }); void melee;
  }
  // somebody hit MY police: apply it to the real officer / car (this is the player whose police they are)
  onCopHit(m) {
    const w = this.wanted; if (!w) return; const d = +m.d || 0;
    if (m.k === 'f') { const o = w.foot.find((q) => q.nid === m.n); if (!o || o.dead) return; o.hp -= d * 1.2; if (o.hp <= 0) w.killFoot(o); else { o.down = Math.max(o.down, 0.6); w.hurtFoot(o); } }
    else { const c = w.cars.find((q) => q.nid === m.n); const cs = c && c.st; if (cs && !cs.wreck) cs.hp = Math.max(0, (cs.hp === undefined ? 100 : cs.hp) - Math.max(6, d * 9)); }
  }
  onJack(m) { const c = this.cars[m.c | 0]; if (c && c === this.drive) this.toggleCar(true); } // somebody stole my car: I am thrown out
  // v269: the CIVIC DA GARAGE shutter (Jang): a button / C opens and closes it when you stand in front of it
  civicB() { if (!this.jang) return null; return this._cvB !== undefined ? this._cvB : (this._cvB = cmbLayout().buildings.find((q) => q.civic) || null); }
  nearShutter(b) { const cb = this.civicB(); if (!cb || this.drive) return null; return Math.hypot(b.x - (CMB.x + cb.x), b.z - (CMB.z + cb.z + cb.d / 2 + 1.5)) < 4.2 && Math.abs(b.y - cb.fy) < 2.5 ? cb : null; }
  shutterToggle(b) { const cb = this.nearShutter(b); if (!cb) return false; setShutter(cb, !cb.shutter.open); A.sfx.door && A.sfx.door(); this.toast && this.toast(cb.shutter.open ? 'GARAGE OPEN' : 'GARAGE CLOSED', 1.5); return true; }
  shutterAnim(dt) { const cb = this.civicB(); if (!cb || !cb.shM) return; const tg = cb.shutter.open ? 1 : 0; cb.shT = cb.shT === undefined ? tg : cb.shT + Math.sign(tg - cb.shT) * Math.min(Math.abs(tg - cb.shT), dt * 0.9);
    const [m1, m2] = cb.shM, H0 = cb.shH || 2.8, h = H0 * Math.max(0.001, 1 - cb.shT); m1.scale.y = Math.max(0.001, 1 - cb.shT); m1.position.y = cb.shFy + H0 - h / 2; m1.visible = cb.shT < 0.995; m2.visible = cb.shT < 0.05; }
  toggleCar(force) {
    if (this.downed && !force) return;
    if (!force && (this.over || this.finished || this.levelTime < 0 || this.menuOpen || (!this.cars.length && !this.squadVehNear(this.me.body)))) return;
    if (force && !this.drive) return;
    const b = this.me.body;
    if (this.drive) { // get out
      const c = this.drive, st = c.st;
      const boatV = cityVeh(st.id).boat, pax = this.paxMode, bail = !force && !boatV && Math.abs(st.speed) > 5.5, vx0 = st.vx, vz0 = st.vz, sp0 = Math.abs(st.speed);
      if (!force && st.y > 1.2 && !this.world.terrain) { return; }
      const hero = !!c.mesh.userData.hero, lx = Math.cos(st.yaw) * (hero ? -1 : 1), lz = -Math.sin(st.yaw) * (hero ? -1 : 1);
      let ox = st.x + lx * 2.4, oz = st.z + lz * 2.4;
      if (hero) for (const [dx, dz] of [[lx * 2.4, lz * 2.4], [-lx * 2.4, -lz * 2.4], [Math.sin(st.yaw) * 3.6, Math.cos(st.yaw) * 3.6], [-Math.sin(st.yaw) * 3.6, -Math.cos(st.yaw) * 3.6]]) { if (this.spotFree(st.x + dx, st.z + dz, c)) { ox = st.x + dx; oz = st.z + dz; break; } }
      let oy = this.world.terrain ? this.world.terrain(ox, oz) + 0.05 : 0.05;
      /* v306: out of a car ON THE BRIDGE you stand on the deck (the ground under it is the river bed: you used to be put at the bottom of the bridge), kept inside the rails */
      if (this.jang && !boatV && cmbOnDeck(st.x - CMB.x, st.z - CMB.z) && !(st.y < BRIDGE.y - 1.7)) { const zl = Math.max(BRIDGE.z - BRIDGE.w / 2 + 0.8, Math.min(BRIDGE.z + BRIDGE.w / 2 - 0.8, oz - CMB.z)); oz = CMB.z + zl; if (cmbOnDeck(ox - CMB.x, oz - CMB.z)) oy = BRIDGE.y + 0.05; }
      if (boatV) {   // off a boat: onto the pier / quay if there is one beside it, otherwise into the water
        const bg = STYLE_GEO[cityVeh(st.id).style], fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), rx = -fz, rz = fx, bxs = (this.info.track && this.info.track.boxes) || [];
        let found = null;
        for (const sd of [1, -1]) for (const dd of [bg.w / 2 + 1.2, bg.w / 2 + 2.4]) for (const al of [0, 2, -2, 4, -4]) { if (found) break;
          const px = st.x + rx * sd * dd + fx * al, pz = st.z + rz * sd * dd + fz * al; if (bxs.some((q) => px > q.x0 && px < q.x1 && pz > q.z0 && pz < q.z1 && q.h > 0.2 && q.h < 0.5)) found = [px, 0.35, pz]; }
        if (found) { ox = found[0]; oz = found[2]; oy = found[1]; } else { const dd = bg.w / 2 + 1.4; ox = st.x + rx * dd; oz = st.z + rz * dd; oy = (this.world.waterY === undefined ? -1.2 : this.world.waterY) - 0.5; }
      }
      if (this.world.terrain && this.world.waterY !== undefined && this.world.terrain(ox, oz) < this.world.waterY - 0.3) oy = this.world.waterY - 0.2;   // out of a car in the sea: swim
      respawn(b, ox, oy, oz, st.yaw); b.hitCd = 0.3;
      if (pax) { /* a passenger leaving never touches the car: the driver keeps driving */ }
      else if (bail) { st.driver = -1; st.parked = false; if (!this.rolling.includes(c)) this.rolling.push(c); }          // jumped out of a moving car: it keeps rolling
      else if (boatV && !force && Math.abs(st.speed) > 2) { st.driver = -1; st.parked = false; if (!this.rolling.includes(c)) this.rolling.push(c); }
      else if (!force) { st.vx = st.vz = st.speed = 0; st.driver = -1; st.parked = true; }
      this.drive = null; this.paxMode = false; this.paxSeat = 0; if (this.paxLbl) this.paxLbl.style.display = 'none';
      if (bail && !this.jang) try {   /* v626: JANG: you jump off a moving vehicle onto your feet (no tumble, no stun, no damage): the vehicle keeps rolling; crashes still throw you out */   // thrown out like being hit by a car: carried by the car's speed, tumbles and gets up
        const l = Math.hypot(vx0, vz0) || 1; b.hitCd = 0; b.immune = 0;
        if (knock(b, vx0 / l * 0.85 + lx * 0.5, vz0 / l * 0.85 + lz * 0.5, Math.min(12, 3 + sp0 * 0.32))) { b.vy = 2.6 + Math.min(2.4, sp0 * 0.07); b.stun = Math.min(2.8, 1.5 + sp0 * 0.045); A.crashSfx(Math.min(9, 3 + sp0 * 0.2)); this.shake = Math.max(this.shake || 0, 0.35); this.hurtFx(Math.min(1, sp0 / 14)); this.particles.emit(b.x, b.y + 0.4, b.z, 10, { color: '#d8d2c4', speed: 3, up: 2, life: 0.5, size: 0.4 }); }
      } catch (e) { console.warn(e); }
      if (this.lightsOn && this.beam) { this.lightsOn = false; this.applyLights(c); this.lightsOn = true; }
      document.body.classList.remove('driving'); A.engineStop(); A.carEngineStop(); A.skidStop(); A.hornStop(); A.sirenStop(); if (hero) { A.carDoor(true); setTimeout(() => A.carDoor(false), 1500); } else A.sfx.door();
      this.g_g(this.me.model.group);
      if ((this.multi || this.jangTeam) && !force && !pax && !c.local) app.net.send({ t: 'carpark', c: this.cars.indexOf(c), x: +st.x.toFixed(2), y: +st.y.toFixed(2), z: +st.z.toFixed(2), r: +st.yaw.toFixed(3) });
      this.camYaw = st.yaw + Math.PI; this.camInit = false; if (NO_TEXT) this.camPitch = 0.17;
    } else {
      const c = this.nearestFreeCar(b) || this.takeSquadVeh(b);
      if (!c) { if (this.shutterToggle(b)) return; const cc = this.wanted && this.wanted.nearestCop(b); if (cc && this.stealCop(cc)) return; const tj = this.nearestJack(b); if (tj) this.startJack(tj); return; }
      { const ci = this.cars.indexOf(c);   // somebody else is driving this vehicle and a seat is free: ride along instead of stealing it
        const cap = this.seatCap(c), pp = c.st.paxs || [], free = [], mc = this.mateCars && this.mateCars.has(ci), used = mc && this.mission && this.mission.cs ? this.mission.cs.paxSeats(ci) : []; for (let k = 0; k < cap - 1; k++) if ((pp[k] === undefined || pp[k] === -1) && !used.includes(k)) free.push(k);
        if (((this.multi && c.st.driver !== -1 && c.st.driver !== this.localId) || mc) && (ci < 12 || ci >= 16) && !c.st.wreck && free.length) {
          this.drive = c; this.paxMode = true; this.paxSeat = free[0]; (c.st.paxs = pp.length ? pp : [-1, -1, -1, -1])[this.paxSeat] = this.localId; c.st.pax = this.localId; b.vx = b.vz = b.vy = 0; b.grounded = true;
          document.body.classList.add('driving'); document.body.classList.remove('near-car'); document.body.classList.remove('near-swing');
          if (c.mesh.userData.hero) { A.carDoor(true); setTimeout(() => A.carDoor(false), 700); } else A.sfx.door();
          this.camPitch = 0.3; this.camYaw = c.st.yaw + Math.PI; this.toast(IS_TOUCH ? 'RIDING ALONG - tap the door to get out' : 'RIDING ALONG - press C to get out'); return;
        } }
      if (this.multi && !c.local && c.st.driver !== -1 && c.st.driver !== this.localId) app.net.send({ t: 'jack', to: c.st.driver, c: this.cars.indexOf(c) }); // carjack: the driver is thrown out
      this.drive = c; c.st.driver = this.localId; c.st.parked = false; if (this.lightsOn) this.applyLights(c);
      if (this.jang && (cityVeh(c.st.id) || {}).model === 'civic') { const cb0 = this.civicB(); if (cb0 && cb0.shutter && !cb0.shutter.open && Math.abs(c.st.x - (CMB.x + cb0.x)) < cb0.w / 2 + 1 && Math.abs(c.st.z - (CMB.z + cb0.z)) < cb0.d / 2 + 1) { setShutter(cb0, true); A.sfx.door && A.sfx.door(); this.toast && this.toast('GARAGE OPENED - drive out', 2); } }   // v291: getting into the Civic opens its garage by itself (the OPEN GARAGE button is hidden while the Civic is the nearest car, so on a phone the car was stuck behind a closed shutter)
      b.vx = b.vz = b.vy = 0; b.grounded = true; document.body.classList.add('driving'); document.body.classList.remove('near-car'); document.body.classList.remove('near-swing');
      if (c.mesh.userData.hero) { const cv = cityVeh(c.st.id); A.carDoor(true); setTimeout(() => A.carDoor(false), 700); setTimeout(() => { if (this.drive === c) { A.engineCrank(cv); A.carEngineStart(cv); } }, 900); } else { A.engineStart(); A.sfx.door(); A.sfx.vroom(); }
      this.camPitch = 0.3; this.camYaw = c.st.yaw + Math.PI;
      this.toast(CAR_SPECS[c.st.id].name.toUpperCase() + '!  ' + (IS_TOUCH ? 'use the joystick to drive, tap the door to get out' : 'W/S drive • A/D steer • C get out'));
    }
  }
  // draw distance: the fog closes in just before it and the far parts of the city (map chunks, cars) are not drawn at all
  setFar() {
    const f = Q.far; CULL.far = IS_TOUCH ? Math.min(300, f * 0.65) : Math.min(520, f * 0.7); try { const jm = this.jang && this.mission && this.mission.cs && this.mission.cs.map; if (jm && jm.setRange && !IS_TOUCH) jm.setRange(0.55 + 0.45 * Math.max(0, Math.min(1, (f - 480) / 620))); } catch { /* noop */ }   // v510: Jang on a laptop - the automatic draw-distance step really shortens the Jang map's view now
    if (!this.meta.city) return;
    // v197: NO haze - the fog only touches the last 15% before the draw distance, which is where the far map chunks stop being drawn (so nothing pops in and nothing looks fuzzy closer up)
    const wide = this.scoped && !(IS_TOUCH && (Q.low2 || (IS_ANDROID && Q.dpr < 0.95))), jb = (IS_TOUCH ? 260 : Q.pretty ? 520 : 400) * (Q.low || Q.low2 ? 0.85 : 1) * (GOJRA ? 0.72 : 1) * (Q.weak && !Q.pretty ? 0.62 : 1);   /* v658: low-end PC: the haze closes in at about 180 m on Gojra (250 m on the other map), so far blocks / bots / cars behind it are not drawn */   /* v634 the dense Gojra town: streets and walls hide what is far, so the haze closes in sooner (laptop 290 m, phone 190 m) and the far blocks are not drawn */   /* v616 PUBG HAZE (Jang only): the fog starts at 40 m and is thick at 260 m on a phone / 400 m on a laptop (PRETTY 520); a scope pushes it back x1.7; whatever is behind the haze is not drawn at all (battlemap setFog) */
    this.fogBase = jb; const jbF = this.fairJb && this.fairJb < jb ? this.fairJb : jb;   /* v719: the shortest haze of everybody in a team-up match (see fairFog) */
    const D = this.jang ? Math.min(760, jbF * (wide ? 1.7 : 1)) : f;   /* v534: looking through a scope the haze steps back to the laptop distance (free: it only reveals what is already drawn) on every phone that has not auto-lowered itself */ this.scene.fog.far = D; this.scene.fog.near = this.jang ? Math.min(40, D * 0.2) : D * 0.85; if (this.jang) CULL.far = Math.min(CULL.far, D + 15);   /* v618: a vehicle beyond the haze is not drawn */ try { const jm2 = this.jang && this.mission && this.mission.cs && this.mission.cs.map; if (jm2 && jm2.setFog) jm2.setFog(D); } catch { /* noop */ }
    if (this.dn) { this.dn.fogFar0 = this.scene.fog.far; this.dn.fogNear0 = this.scene.fog.near; }
    this.cullT = 0;
  }
  cullFar(dt) {
    if (this.jang && this._farSc !== !!this.scoped) { this._farSc = !!this.scoped; this.setFar(); }
    this.cullT = (this.cullT || 0) - dt; if (this.cullT > 0 || !this.world.chunks) return; this.cullT = 0.25;
    const p = this.camera.position, f = Q.far; for (const c of this.world.chunks) { const dx = c.x - p.x, dz = c.z - p.z, R = f + c.r; c.m.visible = dx * dx + dz * dz < R * R; }
  }
  // 0..1: how close the coast is (the waves get louder); 1 when you are on the water
  seaProx(x, z) {
    const T = this.world.terrain, W = this.world.waterY; if (!T || W === undefined) return 0; if (T(x, z) < W - 0.1) return 1;
    for (const d of [8, 20, 40, 70, 110]) for (let k = 0; k < 8; k++) { const a = k * 0.7854; if (T(x + Math.cos(a) * d, z + Math.sin(a) * d) < W - 0.1) return Math.max(0, 1 - d / 140); }
    return 0;
  }
  g_g(g) { g.scale.setScalar(1); g.rotation.x = 0; }
  // a mission puts the player straight behind the wheel: start the engine sound (and the lights) the same way getting into the car does
  engineOn(c) { try { if (this.lightsOn) this.applyLights(c); A.engineStop(); A.carEngineStop(); if (c.mesh.userData.hero) { A.engineCrank(cityVeh(c.st.id)); A.carEngineStart(cityVeh(c.st.id)); } else A.engineStart(); } catch (e) { console.warn(e); } }
  // DAMAGE FX (GTA V style), by health: <62 thin white fumes from under the hood, <35 heavy dark smoke, <15 black smoke + flames licking out of the engine bay, 0 = inferno.
  // The smoke swells as it rises and is dragged back by the car's own speed; flames / embers are additive so they glow.
  carFx(st, dt, near) {
    if (!near || st.wreck) return; const hp = st.hp === undefined ? 100 : st.hp; if (hp >= 62) return;
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), q = IS_TOUCH ? 0.6 : 1, vx = (st.vx || 0) * 0.55, vz = (st.vz || 0) * 0.55, R = Math.random;
    const lvl = hp <= 0 ? 4 : hp < 15 ? 3 : hp < 35 ? 2 : 1, hx = st.x + fx * 1.55, hz = st.z + fz * 1.55, hy = st.y + 0.95;
    const rate = [0, 7, 13, 22, 34][lvl] * q; st.fxA = (st.fxA || 0) + dt * rate;
    while (st.fxA >= 1) {
      st.fxA -= 1;
      if (lvl === 1) this.particles.emit(hx, hy, hz, 1, { color: '#e4e4e4', alpha: 0.4, size: 0.5, grow: 2.4, speed: 0.12, up: 1.2, life: 1.9, gravity: -0.45, spread: 0.3, vx, vz });
      else if (lvl === 2) { this.particles.emit(hx, hy, hz, 1, { color: R() < 0.35 ? '#a8a8a8' : '#4b4b4b', alpha: 0.7, size: 0.75, grow: 3.4, speed: 0.2, up: 1.9, life: 2.7, gravity: -0.55, spread: 0.4, vx, vz }); }
      else {
        this.particles.emit(hx + (R() - 0.5) * 0.5, hy + 0.1, hz + (R() - 0.5) * 0.5, 1, { color: R() < 0.7 ? '#171717' : '#3a3633', alpha: 0.85, size: 0.95, grow: 4.2, speed: 0.3, up: 2.7, life: 3.4, gravity: -0.6, spread: 0.5, vx, vz });
        const sp = lvl === 4 ? 1.1 : 0.55;   // flames: bright core + orange tongue, additive
        this.fxP.emit(hx + (R() - 0.5) * sp, hy - 0.05, hz + (R() - 0.5) * sp, 1, { color: R() < 0.45 ? '#ffd23f' : '#ff6a12', alpha: 0.9, size: lvl === 4 ? 1.6 : 1.0, speed: 0.35, up: 2.3, life: 0.5, gravity: -2.4, spread: sp, vx: vx * 0.5, vz: vz * 0.5 });
        if (R() < 0.18 * lvl) this.fxP.emit(hx, hy + 0.2, hz, 1, { color: '#ffb347', alpha: 1, size: 0.14, speed: 2.4, up: 4.5, life: 0.9, gravity: 5, spread: 0.3 });   // sparks
        if (lvl === 4 && R() < 0.5) this.fxP.emit(st.x - fx * 0.2 + (R() - 0.5), st.y + 1.1, st.z - fz * 0.2 + (R() - 0.5), 1, { color: '#ff7a1a', alpha: 0.8, size: 0.9, speed: 0.4, up: 2.0, life: 0.55, gravity: -2, spread: 1.0 });
      }
    }
  }
  // FIRE SPREADS: every vehicle burning (0 health) heats the ones standing next to it (they smoke, catch fire and blow up in turn); an explosion also hurts the neighbours at once
  fireCars() {
    const out = [];
    for (const c of this.cars) if (c.st.hl && c.st.id < 30 && !c.st.sunk) out.push(c.st);
    if (this.tai && (!this.multi || this.simHost)) for (const c of this.tai.cars) if (c.mode !== 'gone' && c.st.hp !== undefined) out.push(c.st);
    if (this.wanted) for (const c of this.wanted.cars) if (c.st) out.push(c.st);
    return out;
  }
  fireSpread(dt) {
    const L = this.fireCars(); let any = false; for (const a of L) if (a.hp !== undefined && a.hp <= 0 && !a.wreck) { any = true; break; } if (!any) return;
    for (const a of L) {
      if (!(a.hp !== undefined && a.hp <= 0 && !a.wreck)) continue;
      for (const b of L) {
        if (b === a || b.wreck || b.sunk) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 7) continue;
        if (b.hp === undefined) b.hp = 100; if (b.hp <= 0) continue;
        b.hp = Math.max(0, b.hp - dt * 11 * (1 - d / 8));   // ~3-5 s of heat per smoke stage when parked right beside it
      }
    }
  }
  blast(st) { for (const b of this.fireCars()) { if (b === st || b.wreck) continue; const d = Math.hypot(b.x - st.x, b.z - st.z); if (d > 8) continue; if (b.hp === undefined) b.hp = 100; b.hp = Math.max(0, b.hp - 38 * (1 - d / 9)); } }
  // fire: a car at 0 health burns for ~6 s, then it is a burnt-out wreck (soot black, cannot be driven); it is replaced by a fresh one at its parking spot after a minute
  // the AI cars: shot at often enough they crack, smoke (the driver gets out), burn, and after a few seconds explode and stay behind as a black wreck; later a fresh one drives in again far away
  updateTrafficFire(dt) {
    if (!this.tai) return; const cp = this.camera.position;
    for (const c of this.tai.cars) {
      const st = c.st; if (st.hp === undefined) continue;
      if (c.mode === 'gone' || (c.mode === 'drive' && (st.wreck || st.hp < 100))) {   // respawned: a fresh car
        if (c.mode === 'gone' || st.wreck) { if (st.wreck) { try { restoreCar(c.m); } catch (e) { /* noop */ } } st.wreck = false; st.hp = 100; st.burnT = 0; st.fled = false; if (st.dmg) st.dmg.length = 0; if (c.m && c.m.userData.drv) c.m.userData.drv.visible = c.mode === 'drive'; }
        if (c.mode === 'gone') continue;
      }
      const near = (st.x - cp.x) ** 2 + (st.z - cp.z) ** 2 < 70 * 70;
      this.carFx(st, dt, near); { const h = c.m && c.m.userData.hero; if (h && !st.wreck) h.hurtLook(st.hp); }
      if (st.hp < 35 && !st.fled) { st.fled = true; if (c.mode === 'drive') { c.mode = 'abandoned'; c.v = Math.min(c.v, 6); this.driverOut(c, 'cower'); } }
      if (st.hp < 35) c.goneT = Math.max(c.goneT || 0, 25);
      if (st.hp <= 0 && !st.wreck) {
        st.burnT = (st.burnT || 0) + dt;
        if (st.burnT > 6) {
          st.wreck = true; try { charCar(c.m); } catch (e) { /* noop */ }
          const dd = Math.hypot(st.x - cp.x, st.z - cp.z);
          this.particles.emit(st.x, st.y + 1, st.z, 40, { color: '#ffb347', speed: 8, up: 6, life: 0.8, size: 0.5, gravity: 8, spread: 1.2 }); this.fxP.emit(st.x, st.y + 1, st.z, 14, { color: '#ff7a1a', alpha: 0.9, size: 2.2, speed: 3, up: 3, life: 0.7, gravity: -1, spread: 1.4 });
          A.sfx.boom(0.55 * Math.max(0.15, 1 - dd / 90)); this.blast(st); if (dd < 40) this.shake = Math.max(this.shake || 0, 0.5 * (1 - dd / 40));
        }
      }
    }
  }
  // police cars wear down like every other vehicle: bullets -> smoke -> flames -> burnt-out wreck (doors gone, windows blown out)
  updateCopFire(dt) {
    if (!this.wanted) return; const cp = this.camera.position;
    for (const c of this.wanted.cars) {
      const st = c.st; if (!st) continue; if (st.hp === undefined) st.hp = 100; if (st.hp >= 100 && !st.wreck) continue;
      st.x = c.x; st.z = c.z; st.yaw = c.yaw || 0; st.y = this.wanted.ground ? this.wanted.ground(c.x, c.z) : 0; st.vx = st.vz = 0;
      const near = (st.x - cp.x) ** 2 + (st.z - cp.z) ** 2 < 70 * 70, hero = c.mesh.userData.hero;
      this.carFx(st, dt, near); if (hero && !st.wreck) hero.hurtLook(st.hp);
      if (st.hp <= 0 && !st.wreck) {
        st.burnT = (st.burnT || 0) + dt;
        if (st.burnT > 6) {
          st.wreck = true; try { charCar(c.mesh); } catch (e) { /* noop */ } c.v = 0; c.parked = true;
          const dd = Math.hypot(st.x - cp.x, st.z - cp.z);
          this.particles.emit(st.x, st.y + 1, st.z, 40, { color: '#ffb347', speed: 8, up: 6, life: 0.8, size: 0.5, gravity: 8, spread: 1.2 }); this.fxP.emit(st.x, st.y + 1, st.z, 14, { color: '#ff7a1a', alpha: 0.9, size: 2.2, speed: 3, up: 3, life: 0.7, gravity: -1, spread: 1.4 });
          A.sfx.boom(0.55 * Math.max(0.15, 1 - dd / 90)); this.blast(st); if (dd < 40) this.shake = Math.max(this.shake || 0, 0.5 * (1 - dd / 40));
        }
      } else if (st.wreck && near && Math.random() < 0.2) this.particles.emit(st.x, st.y + 1.0, st.z, 1, { color: '#2b2b2b', speed: 0.3, up: 1.8, life: 1.6, size: 1.0, gravity: -0.7, spread: 0.8 });
    }
  }
  updateCarFire(dt) {
    const cp = this.camera.position;
    for (const c of this.cars) {
      const st = c.st, hero = c.mesh.userData.hero; if (!hero) continue;
      if (!st.home) st.home = { x: st.x, z: st.z, yaw: st.yaw };
      // a parked car is never simulated, so anything left over from its last moment (still in the air, spinning, tipped on its side) would hang there for ever: let it fall, stop turning and settle flat
      if (c !== this.drive && !this.rolling.includes(c) && st.driver === -1 && !st.sunk && !(st.id >= 30 && st.id <= 32)) {
        if (!this.multi && (st.air || Math.abs(st.yr || 0) > 0.05)) { this.rolling.push(c); }
        else { const k = Math.exp(-5 * dt); if (st.pitch) st.pitch *= k; if (st.roll) st.roll *= k; if (st.yr) st.yr = 0; if (c.mesh.rotation.z) c.mesh.rotation.z *= k; }
      }
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), near = (st.x - cp.x) ** 2 + (st.z - cp.z) ** 2 < 70 * 70;
      this.carFx(st, dt, near); if (st.hp !== undefined) hero.hurtLook(st.hp);
      if (near && st.id >= 30 && st.id <= 32 && Math.abs(st.speed) > 1.5) {   // boat wake: foam at the stern and a bow spray
        const bg = STYLE_GEO[cityVeh(st.id).style], fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), k = Math.min(1, Math.abs(st.speed) / 14); st.wkA = (st.wkA || 0) + dt * (10 + 30 * k);
        while (st.wkA >= 1) { st.wkA -= 1; const w = this.world.waterY === undefined ? -1.2 : this.world.waterY, sd = Math.random() - 0.5;
          this.particles.emit(st.x - fx * bg.L * 0.45 + fz * sd * bg.w * 0.7, w + 0.1, st.z - fz * bg.L * 0.45 - fx * sd * bg.w * 0.7, 1, { color: '#e8f4ff', speed: 1.6 + 2 * k, up: 1.2 + 1.5 * k, life: 0.7, size: 0.45 + 0.4 * k });
          if (k > 0.3) for (const s2 of [-1, 1]) this.particles.emit(st.x + fx * bg.L * 0.3 - fz * s2 * bg.w * 0.4, w + 0.2, st.z + fz * bg.L * 0.3 + fx * s2 * bg.w * 0.4, 1, { color: '#ffffff', speed: 1.8 + 3 * k, up: 2 + 2 * k, life: 0.5, size: 0.3 + 0.3 * k }); } }
      { const hz = st.hp !== undefined && st.hp > 0 && st.hp < 100 && !st.wreck && Math.abs(st.speed) < 3 ? homeZone(st.x, st.z) : null;   // parked in a garage: fixed after 30 s
        if (hz && hz.zone === 'garage') {
          st.garT = (st.garT || 0) + dt;
          if (near && Math.random() < 0.25) this.particles.emit(st.x + (Math.random() - 0.5) * 2, st.y + 0.9, st.z + (Math.random() - 0.5) * 2, 1, { color: '#8fd3ff', speed: 1.2, up: 1.6, life: 0.6, size: 0.12, gravity: 2 });
          if (st.garT >= 30) { st.garT = 0; st.hp = 100; hero.repair(); A.sfx.pickup(); this.particles.emit(st.x, st.y + 1, st.z, 40, { rainbow: true, speed: 4, up: 4, life: 0.8, size: 0.25 }); }
        } else st.garT = 0; }
      if (st.sunk && st.driver === -1 && this.drive !== c) { st.sunkT = (st.sunkT || 0) + dt; if (st.sunkT > 40 && (st.x - this.me.body.x) ** 2 + (st.z - this.me.body.z) ** 2 > 40 * 40 && st.home) { st.sunkT = 0; st.wet = 0; st.sd = 0; st.sunk = false; st.x = st.home.x; st.z = st.home.z; st.yaw = st.home.yaw; st.vx = st.vz = st.speed = 0; st.pitch = 0; st.y = this.world.terrain ? this.world.terrain(st.x, st.z) : 0; st.parked = true; } } else if (!st.sunk) st.sunkT = 0;
      if ((st.wreck || (st.hp !== undefined && st.hp <= 0)) && st.driver === -1 && !st.air) { const k = Math.exp(-4 * dt); st.yr = (st.yr || 0) * k; st.vx *= k; st.vz *= k; st.speed = (st.speed || 0) * k; st.steer = 0; if (st.pitch) st.pitch *= k; if (st.roll) st.roll *= k; }   // a dead car just stops where it is: it never keeps spinning or tumbling on the road
      if (st.hp !== undefined && st.hp <= 0 && !st.wreck) {
        st.burnT = (st.burnT || 0) + dt;
        if (st.burnT > 6) {   // burnt out (the driver, if still inside, is thrown out by the blast)
          st.wreck = true; st.wreckT = 0; charCar(c.mesh);
          this.particles.emit(st.x, st.y + 1, st.z, 40, { color: '#ffb347', speed: 8, up: 6, life: 0.8, size: 0.5, gravity: 8, spread: 1.2 }); this.fxP.emit(st.x, st.y + 1, st.z, 14, { color: '#ff7a1a', alpha: 0.9, size: 2.2, speed: 3, up: 3, life: 0.7, gravity: -1, spread: 1.4 }); { const dd = Math.hypot(st.x - cp.x, st.z - cp.z); A.sfx.boom(0.55 * Math.max(0.15, 1 - dd / 90)); this.blast(st); }
          if (this.drive === c) { this.toggleCar(true); const b = this.me.body; b.hitCd = 0; b.immune = 0; if (knock(b, Math.sin(st.yaw + 2), Math.cos(st.yaw + 2), 16)) { b.vy = 6; b.stun = 2.4; A.crashSfx(10); this.shake = 0.8; } }
        }
      } else if (st.wreck) {
        st.wreckT += dt; if (near && st.wreckT < 25 && Math.random() < 0.3) this.particles.emit(st.x, st.y + 1.0, st.z, 1, { color: '#2b2b2b', speed: 0.3, up: 1.8, life: 1.6, size: 1.0, gravity: -0.7, spread: 0.8 });
        const far = (st.x - this.me.body.x) ** 2 + (st.z - this.me.body.z) ** 2 > 30 * 30;
        if (st.wreckT > 60 && far) { restoreCar(c.mesh); hero.repair(); st.wreck = false; st.burnT = 0; st.hp = 100; st.x = st.home.x; st.z = st.home.z; st.yaw = st.home.yaw; st.vx = st.vz = st.speed = 0; st.parked = true; st.driver = -1; }
      }
    }
  }
  // cars that somebody jumped out of keep rolling and slow down by themselves, then park
  stepRolling(dt) {
    if (!this.rolling.length) return;
    for (const c of this.rolling.slice()) {
      const st = c.st;
      if (c === this.drive) { this.rolling.splice(this.rolling.indexOf(c), 1); continue; }
      if (this.jang) this.jangBoxes(st);
    const others = this.cars.filter((q) => q !== c).map((q) => q.st); if (this.info.trafficList) for (const q of this.info.trafficList) others.push(q); others.push(...this.extraCars()); others.push(...this.svStates());
      for (let i = 0; i < 2; i++) { const e = stepCar(st, dt / 2, { gas: -0.35, steer: 0 }, this.info.track, others, Math.max(0, this.levelTime)); if (e && i === 0) { A.crashSfx(st.crash || 5); this.particles.emit(st.x, st.y + 0.8, st.z, 12, { color: '#ffd9a0', speed: 5, up: 3, life: 0.4, size: 0.2 }); st.crash = 0; } }
      const hero = c.mesh.userData.hero; if (hero && st.dmgQ && st.dmgQ.length) { for (const q of st.dmgQ) hero.dent(q.lx, q.lz, Math.min(0.3, 0.07 + q.d * 0.012)); st.dmgQ.length = 0; hero.hurtLook(st.hp); }
      if (Math.abs(st.speed) < 0.4 && !st.air && Math.abs(st.vy || 0) < 0.5 && !((st.wet || 0) > 0 && !st.sunk)) { st.yr = 0; st.vx = st.vz = st.speed = 0; st.parked = true; st.driver = -1; this.rolling.splice(this.rolling.indexOf(c), 1); if (this.multi || this.jangTeam) app.net.send({ t: 'carpark', c: this.cars.indexOf(c), x: +st.x.toFixed(2), y: +st.y.toFixed(2), z: +st.z.toFixed(2), r: +st.yaw.toFixed(3) }); }
    }
  }
  // JANG: the walls, towers, trees and props of the island that are near the jeep (a few boxes, not all 4900) - the car physics bumps against them like against the GTA buildings
  jangBoxes(st) {
    const L = cmbLayout(), lx = st.x - CMB.x, lz = st.z - CMB.z, Bk = L.B, ci = Math.floor(lx / Bk), cj = Math.floor(lz / Bk), out = [], seen = new Set();
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) { const a = L.bucket.get(i * 4099 + j); if (!a) continue;
      for (const q of a) { if (seen.has(q)) continue; seen.add(q); const k = q.k; if (k === 'floor' || k === 'roof' || k === 'step' || k === 'win' || k === 'shot' || k === 'lootnew' || k === 'tower' || q.y1 - q.y0 < 0.5 || q.open) continue; if (q._hi === undefined) q._hi = q.k !== 'rail' && q.y0 > cmbHt((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2) + 1.9;   /* v301: the bridge RAILS are walls for a jeep */ if (q._hi) continue;   /* v278: a lintel over a doorway (or an upper floor) is NOT a wall for a car: this is what stopped the Civic in the garage door */   // v222: EVERY upright solid stops the jeep (sandbags, barriers, rails, crates, benches... were missing, so it drove through them)
        out.push(q._cb || (q._cb = { x0: CMB.x + q.x0, x1: CMB.x + q.x1, z0: CMB.z + q.z0, z1: CMB.z + q.z1, h: q.y1 })); } }
    this.info.track.boxes = out; this.info.track._all = null;
    const lim = CMB.half - 10; st.x = CMB.x + Math.max(-lim, Math.min(lim, st.x - CMB.x)); st.z = CMB.z + Math.max(-lim, Math.min(lim, st.z - CMB.z));
  }
  updateDrive(dt, canMove) {
    const c = this.drive, st = c.st, b = this.me.body;
    if (this.paxMode) { b.x = st.x; b.y = st.y; b.z = st.z; b.vx = b.vz = b.vy = 0; b.yaw = st.yaw; b.grounded = true; b.stun = 0; b.swim = 0; return; }   // a passenger: the car (driven on the other player's screen) carries me
    let gas = 0, steer = 0;
    if (canMove) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) gas++; if (keys.has('KeyS') || keys.has('ArrowDown')) gas--;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steer++; if (keys.has('KeyA') || keys.has('ArrowLeft')) steer--;
      { const tgt = (touch.sr ? 1 : 0) - (touch.sl ? 1 : 0); touch.bs += (tgt - touch.bs) * Math.min(1, dt * (tgt ? 5 : 9)); if (Math.abs(touch.bs) > 0.02) steer += touch.bs; else touch.bs = 0;   // on-screen steering arrows ease in and out
        gas += (touch.gas ? 1 : 0) - (touch.brk ? 1 : 0); }
      if (touch.x || touch.y) { // phone: left-screen joystick like a steering wheel + pedal: up = gas, down = brake / reverse, left / right = steer (works while accelerating)
        // a steady thumb pushing UP to accelerate always wanders a little sideways: a dead zone that grows with the push, then a soft curve (small movements = gentle steering, the edge = full lock)
        const ty = Math.abs(touch.y) < 0.12 ? 0 : touch.y, PBt = !!this.jang, dz = PBt ? 0.13 + 0.1 * Math.min(1, Math.abs(touch.y) * 1.3) : 0.2 + 0.16 * Math.min(1, Math.abs(touch.y) * 1.3), ax = Math.abs(touch.x);   // v704: Jang: smaller dead zone, full lock at 80% of the stick, nearly linear (was 95% and a x^1.5 curve)
        const sv = ax <= dz ? 0 : Math.pow(Math.min(1, (ax - dz) / ((PBt ? 0.8 : 0.95) - dz)), PBt ? 1.15 : 1.5);
        gas += ty; steer += Math.sign(touch.x) * sv;
      }
    }
    const others = this.cars.filter((q) => q !== c).map((q) => q.st); if (this.info.trafficList) for (const q of this.info.trafficList) others.push(q); others.push(...this.extraCars()); others.push(...this.svStates());
    st.pubg = !!this.jang;   /* v704: PUBG-style sharp steering in Jang (see cityveh.js) */
    let ev = ''; const inp = { gas: clamp(gas, -1, 1), steer: clamp(steer, -1, 1) }; if (touch.hb || (canMove && keys.has('Space'))) inp.hb = true; if (this.mission && (this.mission.hold || this.mission.spectating)) { inp.gas = 0; inp.steer = 0; inp.hb = true; }   // mission countdown: held on the start line
    if (this.jang) this.jangBoxes(st);   // v223: the jeep YOU drive bumps into the island's walls, trees and props (this was only done for a jeep rolling after you got out)
    for (let i = 0; i < 2; i++) ev = stepCar(st, dt / 2, inp, this.info.track, others, Math.max(0, this.levelTime)) || ev;
    if ((st.wet || 0) > 0 && !this.wetFx) { this.wetFx = true; A.sfx.splash && A.sfx.splash(0.9); this.particles.emit(st.x, (this.world.waterY || 0) + 0.3, st.z, 30, { color: '#cfeaff', speed: 5, up: 6, life: 0.8, size: 0.4, gravity: 14, spread: 1 }); this.toast && this.toast('The car is sinking - get out!'); }
    if (!(st.wet > 0)) this.wetFx = false;
    if ((st.sd || 0) > 1.15 && !this.paxMode) { this.toggleCar(true); st.driver = -1; st.parked = false; if (!this.rolling.includes(c)) this.rolling.push(c); return; }
    if (c.mesh.userData.hero) {
      const hero = c.mesh.userData.hero;
      if (st.dmgQ && st.dmgQ.length) { for (const q of st.dmgQ) hero.dent(q.lx, q.lz, Math.min(0.3, 0.07 + q.d * 0.012)); st.dmgQ.length = 0; hero.hurtLook(st.hp); }
      // the repair bay: park in the ring and the car is fixed in a couple of seconds
      { const dxr = st.x - REPAIR.x, dzr = st.z - REPAIR.z, inBay = dxr * dxr + dzr * dzr < REPAIR.r * REPAIR.r && Math.abs(st.speed) < 6;
        if (inBay && st.hp < 100) {
          this.repairT += dt; this.repairFx = (this.repairFx || 0) - dt;
          if (this.repairFx <= 0) { this.repairFx = 0.18; this.particles.emit(st.x + (Math.random() - 0.5) * 2, st.y + 0.9, st.z + (Math.random() - 0.5) * 2, 4, { color: '#8fd3ff', speed: 2.2, up: 2.5, life: 0.5, size: 0.14, gravity: 4 }); A.sfx.click(); }
          if (this.repairT > 2.4) { st.hp = 100; this.repairT = 0; hero.repair(); A.sfx.pickup(); this.particles.emit(st.x, st.y + 1, st.z, 40, { rainbow: true, speed: 4, up: 4, life: 0.8, size: 0.25 }); }
        } else this.repairT = 0; }
      { const hb = $('car-hp-i'); if (hb) { const h = Math.round(st.hp === undefined ? 100 : st.hp); if (hb.dataset.v !== String(h)) { hb.dataset.v = String(h); hb.style.width = h + '%'; hb.style.background = h > 55 ? '#4ade80' : h > 25 ? '#facc15' : '#ef4444'; } } }
      if (ev) {
        A.crashSfx(st.crash || 6);
        const q = IS_TOUCH ? 0.6 : 1, hit = st.crash || 6, nx = st.x + Math.sin(st.yaw) * Math.sign(st.speed || 1) * 1.9, nz = st.z + Math.cos(st.yaw) * Math.sign(st.speed || 1) * 1.9;
        this.particles.emit(nx, st.y + 0.6, nz, Math.round((ev === 'crash' ? 16 : 6) * q), { color: '#ffcf6a', speed: 6 + hit * 0.3, up: 3, life: 0.35, size: 0.1, gravity: 14, spread: 0.6 });   // sparks
        this.particles.emit(nx, st.y + 0.7, nz, Math.round((ev === 'crash' ? 9 : 4) * q), { color: '#b9b9b9', speed: 1.6, up: 1.4, life: 1.1, size: 0.9, gravity: -0.6, spread: 0.8 });                // dust / smoke puff
        this.shake = Math.max(this.shake || 0, Math.min(1, 0.12 + (st.crash || 0) * 0.04));
        { const bike = !!c.mesh.userData.bike, cr = st.crash || 0;   // GTA V: no health bar - a crash only tints the screen red for a moment (a rider is more exposed than a driver in a car)
          if (cr > 4) this.hurtFx(Math.min(1, (cr - 3) / (bike ? 14 : 24)) * (bike ? 1 : 0.6));
          if (bike && cr > 13 && !this.paxMode) { this.toggleCar(true); st.driver = -1; st.parked = false; if (!this.rolling.includes(c)) this.rolling.push(c);   /* v859: thrown over the handlebars - the bike used to stay marked as DRIVEN by you (driver = your id) and was never ridable again; now it is free and rolls to a stop like any other bike you leave */ const rb = this.me.body; rb.hitCd = 0; rb.immune = 0; if (knock(rb, Math.sin(st.yaw), Math.cos(st.yaw), Math.min(14, 5 + cr * 0.5))) { rb.vy = 3.5 + Math.min(3, cr * 0.15); rb.stun = 2.4; this.hurtFx(1); } } }   // a hard hit throws the biker over the handlebars
        st.crash = 0; }
    } else {
    if (ev === 'bump') { A.sfx.land(18); this.particles.emit(st.x, 0.8, st.z, 12, { color: '#ffd23f', speed: 4, up: 3, life: 0.4, size: 0.25 }); this.shake = Math.max(this.shake || 0, 0.25); }
    if (ev === 'crash') { A.sfx.land(34); this.particles.emit(st.x, 0.9, st.z, 26, { color: '#ffb347', speed: 7, up: 5, life: 0.6, size: 0.35 }); this.shake = Math.max(this.shake || 0, Math.min(1, 0.4 + (st.crash || 0) * 0.04)); st.crash = 0; }
    }
    b.x = st.x; b.y = st.y; b.z = st.z; b.vx = st.vx; b.vz = st.vz; b.vy = 0; b.grounded = true; b.ground = null; b.yaw = st.yaw; b.stun = 0;
    if (c.mesh.userData.hero) { A.carEngineSet(st.rpm, st.load, st.speed); A.skidSet(0); } else A.engineSet(Math.abs(st.speed) / CAR_SPECS[st.id].max, gas > 0);
    this.hornCd -= dt; this.skidT -= dt; this.honkAnim = Math.max(0, (this.honkAnim || 0) - dt);
    if (c.mesh.userData.hero) {
      this.smokeT = (this.smokeT || 0) - dt;
      if (this.smokeT <= 0) {
        this.smokeT = IS_TOUCH ? 0.09 : 0.05;
        const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
        if (st.skid > 0.25 && Math.abs(st.speed) > 5) for (const sgn of [-1, 1]) this.particles.emit(st.x - fx * 1.25 + fz * sgn * 0.85, st.y + 0.12, st.z - fz * 1.25 - fx * sgn * 0.85, 1, { color: '#e6e6e6', speed: 0.5, up: 0.7, life: 0.9, size: 0.7, gravity: -0.35, spread: 0.2 });   // tyre smoke
        else if (st.load > 0.9 && st.speed > 0.5 && st.speed < 5 && st.gear === 1) this.particles.emit(st.x - fx * 1.25, st.y + 0.1, st.z - fz * 1.25, 1, { color: '#d0d0d0', speed: 0.4, up: 0.5, life: 0.6, size: 0.45, gravity: -0.3 });       // wheelspin off the line
      }
    } else if (st.drift > 0.55 && Math.abs(st.speed) > 8) {
      if (this.skidT <= 0) { this.skidT = 0.25; A.sfx.skid(); }
      for (const sgn of [-1, 1]) this.particles.emit(st.x - Math.sin(st.yaw) * 1.5 + Math.cos(st.yaw) * sgn * 0.9, 0.25, st.z - Math.cos(st.yaw) * 1.5 - Math.sin(st.yaw) * sgn * 0.9, 1, { color: '#e8e8e8', speed: 1.2, up: 1.2, life: 0.5, size: 0.5, gravity: -0.5 });
    }
    if (st.boost > 0 && Math.random() < 0.8) this.particles.emit(st.x - Math.sin(st.yaw) * 2.2, 0.5, st.z - Math.cos(st.yaw) * 2.2, 1, { color: '#ffb347', speed: 2, up: 1, life: 0.35, size: 0.4 });
  }
  honkOn() { if (this.paxMode) return; this.honkAnim = 0.6;
    if (this.drive && cityVeh(this.drive.st.id).extra === 'police') { const n = performance.now(); if (n - (this._sirT || 0) < 350) return; this._sirT = n; if (A.sirenOn()) A.sirenStop(); else A.sirenStart(); return; }   // police car: the horn button is the siren switch
    if (this.peds && this.drive) { this.peds.startle(this.drive.st.x, this.drive.st.z, 17); this.evt({ k: 'st', x: +this.drive.st.x.toFixed(1), z: +this.drive.st.z.toFixed(1), r: 17 }); } if (this.drive && this.drive.mesh.userData.hero) { const hv = cityVeh(this.drive.st.id); A.hornStart(hv.hornHz, hv.glb ? 'bike' : undefined); } else this.honk(); }
  honkOff() { A.hornStop(); }
  honk() { if (this.drive && !this.paxMode && this.hornCd <= 0) { this.honkAnim = 1.1; const big = CAR_SPECS[this.drive.st.id].racer; this.hornCd = big ? 0.9 : 0.4; big ? A.sfx.honkBig() : A.sfx.honk(); if (big) this.shake = Math.max(this.shake || 0, 0.12); } }
  onCars(cars) { // parked-car positions from the server (for players who join late)
    for (const k of Object.keys(cars || {})) { const c = this.cars[+k], d = cars[k]; if (!c || !d || c === this.drive) continue; c.st.x = +d.x; c.st.z = +d.z; c.st.y = +d.y || 0; c.st.yaw = +d.r; c.mesh.position.set(c.st.x, c.st.y, c.st.z); c.mesh.rotation.y = c.st.yaw; }
  }
  // the thief's getaway car is a real, heavy obstacle (mission 2): you bounce off it, and it knocks you down on foot
  // solid cars that are not in this.cars: the thief's getaway car and the police patrol cars
  extraCars() { const r = []; const tc = this.thiefCar(); if (tc) r.push(tc); if (this.mission && this.mission.mission === 'snipe') r.push(...this.mission.ss.solids()); if (this.wanted) for (const s of this.wanted.states()) r.push(s); return r; }
  thiefCar() { const ts = this.mission && this.mission.ts; return ts && ts.carSt || null; }
  // pedestrians vs cars: parked cars are solid, fast cars bonk you away
  softCars(b, canMove) {
    if (!canMove || this.finished) return;
    const list = this.cars.filter((c) => c !== this.drive).map((c) => c.st); if (this.info.trafficList) for (const q of this.info.trafficList) list.push(q); list.push(...this.extraCars()); if (this.jang) for (const q of this.svStates()) if (Math.hypot(q.vx || 0, q.vz || 0) < 1) list.push(q);   /* v860: a standing AI squad jeep / bike is solid for you on foot too (you walked through it) */
    for (const st of list) {
      const spec = CAR_SPECS[st.id], dx = b.x - st.x, dz = b.z - st.z;
      if (dx * dx + dz * dz > 40 || Math.abs(b.y - st.y) > 2.5) continue;
      const hl0 = st.hl || spec.hl, hw0 = st.hw || spec.hw;
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), lz = dx * fx + dz * fz, lx = -dx * fz + dz * fx, hl = hl0 + P.R + 0.05, hw = hw0 + P.R + 0.05;
      if (Math.abs(lz) >= hl || Math.abs(lx) >= hw) continue;
      // CLIMBING ON: a normal jump (~0.7 m) clears the bonnet / boot (0.95 m), a second one the roof (1.45 m); once your feet are over the top you stand on it and can walk across
      if (!spec.bike && st.id < 30 && hw0 > 0.7 && hl0 < 3.1 && Math.abs(st.speed) < 3 && !(st.sunk)) {
        const top = st.y + (Math.abs(lz) / hl0 > 0.58 ? 0.95 : 1.45);
        if (b.y >= top - 0.38 && b.vy <= 2 && b.stun <= 0) { if (b.y < top + 0.15 || b.grounded) { b.y = top; b.vy = Math.min(b.vy, 0); b.grounded = true; b.ground = null; b.jumping = false; b.coyote = 0.11; } continue; }
      }
      if (Math.abs(st.speed) > 4 && b.hitCd <= 0) { // a moving car hits you: thrown aside
        const sg = Math.sign(st.speed) || 1; let nx = fx * sg, nz = fz * sg; nx += -fz * Math.sign(lx || 1) * 0.5; nz += fx * Math.sign(lx || 1) * 0.5; const l = Math.hypot(nx, nz) || 1;
        if (knock(b, nx / l, nz / l, Math.min(22, 4 + Math.abs(st.speed) * 0.85))) { b.vy = 5 + Math.min(4, Math.abs(st.speed) * 0.12); b.stun = Math.min(3.2, 1.8 + Math.abs(st.speed) * 0.05); b.immune = 0; A.sfx.thud(1); A.voice.pain && A.voice.pain(0.8); A.crashSfx(Math.min(10, 4 + Math.abs(st.speed) * 0.2)); this.shake = Math.max(this.shake || 0, 0.3); this.particles.emit(b.x, b.y + 0.8, b.z, 8, { color: '#ffd9a0', speed: 3, up: 2, life: 0.4, size: 0.2 }); continue; }
      }
      const pz = hl - Math.abs(lz), px = hw - Math.abs(lx);
      if (pz < px) { const k = Math.sign(lz || 1) * pz; b.x += fx * k; b.z += fz * k; } else { const k = Math.sign(lx || 1) * px; b.x += -fz * k; b.z += fx * k; }
    }
  }
  updateCars(dt, canMove) {
    this.lastDt = dt;
    const b = this.me.body, t = performance.now() / 1000;
    // who drives what (remote drivers stream their car pose through their normal snapshots)
    for (const c of this.cars) { c.st.pax = -1; if (!c.st.paxs) c.st.paxs = [-1, -1, -1, -1]; else c.st.paxs[0] = c.st.paxs[1] = c.st.paxs[2] = c.st.paxs[3] = -1; }
    const seatFree = (c, want) => { const cap = Math.max(1, this.seatCap(c) - 1); for (let k = 0; k < cap; k++) { const q = (want + k) % cap; if (c.st.paxs[q] === -1) return q; } return want % cap; };
    let driverSeen = false; const dIdx = this.drive ? this.cars.indexOf(this.drive) : -1;
    if (this.drive && this.paxMode) { this.drive.st.paxs[this.paxSeat | 0] = this.localId; this.drive.st.pax = this.localId; }
    for (const c of this.cars) if ((c !== this.drive || this.paxMode) && !this.rolling.includes(c)) { c.st.driver = -1; c.st.speed = 0; c.st.vx = c.st.vz = 0; }
    if (this.mateCars) for (const [i, m] of this.mateCars) { const c = this.cars[i]; if (!c || (c === this.drive && !this.paxMode)) continue; const st = c.st, py = st._py === undefined ? m.yaw : st._py, dy = ((m.yaw - py + Math.PI * 3) % (Math.PI * 2)) - Math.PI; st.driver = m.id; st.parked = false; st.x = m.x; st.y = m.y; st.z = m.z; st.speed = m.sp; st.vx = Math.sin(m.yaw) * m.sp; st.vz = Math.cos(m.yaw) * m.sp; st.steer += (clamp(-dy / Math.max(dt, 0.008) * 0.45, -1, 1) - st.steer) * Math.min(1, dt * 8); st.yaw = st._py = m.yaw; }   // v240: a jeep a teammate / another player drives is moved here (and shown driven)
    const ags = [];
    for (const r of this.remotes.values()) {
      const g = r.model.group; g.rotation.order = 'YXZ';
      if (!r.has) continue;
      if (this.ghost(r)) { g.visible = false; if (r.vcar) r.vcar.mesh.visible = false; continue; }
      g.visible = true; if (r.vcar) r.vcar.mesh.visible = true;
      if (!(r.flags & LOCALCAR) && r.vcar) { this.scene.remove(r.vcar.mesh); r.vcar = null; }
      if (r.flags & 256) {
        const c = (r.flags & LOCALCAR) ? this.remoteCar(r) : this.cars[carFlagIdx(r.flags)];
        if (c && (c !== this.drive || this.paxMode)) {
          const st = c.st, dy = ((r.yaw - (st._py ?? r.yaw) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          if (c === this.drive) driverSeen = true; r.onBike = !!c.mesh.userData.bike; st.driver = r.id; st.parked = false; st.x = r.x; st.z = r.z; { const py = st.y; st.y = r.y || 0; st.pitch += ((Math.abs(r.speed) > 1 ? Math.atan2(st.y - py, Math.max(0.01, Math.abs(r.speed) * dt)) : 0) - st.pitch) * Math.min(1, dt * 8); } st.speed = r.speed; st.vx = Math.sin(r.yaw) * r.speed; st.vz = Math.cos(r.yaw) * r.speed; st._py = r.yaw;
          st.steer += (clamp(-dy / Math.max(dt, 0.008) * 0.45, -1, 1) - st.steer) * Math.min(1, dt * 8); st.yaw = r.yaw;
          this.seatModel(g, c); this.tagScale(r.tag, g.position, 1);
        }
      } else if (r.flags & PAX) {   // a passenger on somebody's car
        const c = this.cars[carFlagIdx(r.flags)];
        if (c) { const sk = seatFree(c, (r.flags >> PAXSEAT) & 3); c.st.paxs[sk] = r.id; c.st.pax = r.id; r.onBike = !!c.mesh.userData.bike; this.seatModel(g, c, true, sk); this.tagScale(r.tag, g.position, 1); }
      } else {
        g.scale.setScalar(1); g.rotation.x = (r.flags & 4096) ? 0.55 : 0;
        if (r.flags & 4096) ags.push([r.x, r.z, 0.35 + Math.min(1, r.speed / 8) * 0.65]);
      }
    }
    if (b.swim > 0.3 && !this.drive) ags.push([b.x, b.z, 0.35 + Math.min(1, Math.hypot(b.vx, b.vz) / 8) * 0.65]);
    if (b.swim > 0.3 && !this.drive && Math.hypot(b.vx, b.vz) > 2 && Math.random() < 0.5) this.particles.emit(b.x, b.waterSurf + 0.08, b.z, 1, { color: '#ffffff', speed: 1.2, up: 1.6, life: 0.5, size: 0.28, gravity: 6, spread: 0.5 });
    for (const pm of this.poolMeshes) {
      const u = pm.wm.material.uniforms; u.time.value = t; pm.cm.material.uniforms.time.value = t;
      for (let i = 0; i < 4; i++) { const a = ags[i], v = u.ag.value[i]; if (a) v.set(a[0], a[1], a[2]); else v.set(0, 0, 0); }
    }
    // underwater tint when the camera dips below the surface
    { let under = false; for (const pm of this.poolMeshes) { const p = pm.pl, cp = this.camera.position; if (cp.x > p.x0 && cp.x < p.x1 && cp.z > p.z0 && cp.z < p.z1 && cp.y < p.surf) under = true; } const uw = $('uw'); if (uw && uw.classList.contains('on') !== under) uw.classList.toggle('on', under); }
    setCityCamera(this.camera.position);
    // cars: pose + wheels
    for (const c of this.cars) { c.mesh.position.set(c.st.x, c.st.y, c.st.z); c.mesh.rotation.y = c.st.yaw; animateCar(c.mesh, c.st, dt); if (this.jang) this.fitCar(c, dt); }
    for (const r of this.remotes.values()) if (r.vcar) { const c = r.vcar; c.mesh.position.set(c.st.x, c.st.y, c.st.z); c.mesh.rotation.y = c.st.yaw; animateCar(c.mesh, c.st, dt); }
    // "get in" prompt
    if (this.drive && this.paxMode) {   // my driver left (or lost the connection): I get out too
      this.drive.st.paxs[this.paxSeat | 0] = this.localId; this.drive.st.pax = this.localId;
      if (this.jangTeam && this.mateCars && this.mateCars.has(this.cars.indexOf(this.drive))) driverSeen = true;   // v242: Jang: my driver is a teammate whose jeep I see moving
      if (driverSeen || (!this.multi && !this.jangTeam) || (!this.jangTeam && this.mission && this.mission.phase && this.mission.phase !== 'idle')) this.paxOrphan = 0; else if ((this.paxOrphan = (this.paxOrphan || 0) + dt) > 1.5) { this.paxOrphan = 0; this.toggleCar(true); }
    }
    this.shutterAnim(dt);
    const nfc = !this.drive && canMove && !this.menuOpen ? (this.nearestFreeCar(b) || (this.jang ? this.squadVehPick(b) : null)) : null;   /* v860: the vehicle in reach (map vehicle, or an empty squad one) */
    const nsh = !this.drive && canMove && !this.menuOpen && !nfc && this.nearShutter(b);
    const near = !this.drive && canMove && !this.menuOpen && (nfc || nsh || this.nearestJack(b) || (this.wanted && this.wanted.nearestCop(b)));
    { const em = document.querySelector('#b-car em'); if (em) { const t = nsh ? (nsh.shutter.open ? 'CLOSE GARAGE' : 'OPEN GARAGE') : 'GET IN'; if (em.textContent !== t) em.textContent = t; } }
    if (!!near !== document.body.classList.contains('near-car')) document.body.classList.toggle('near-car', !!near);
    if (this.drive) { const sp = $('car-speed'); if (sp) { const n = Math.round(Math.abs(this.drive.st.speed) * 3.6); if (sp.firstElementChild.textContent !== String(n)) sp.firstElementChild.textContent = n; } }
  }

  onFell() {
    const b = this.me.body;
    if (this.meta.city && this.safeHist && this.safeHist.length) {   // GTA-style: back to where you were standing a couple of seconds ago, no flash, no trip home
      const q = this.safeHist[Math.max(0, this.safeHist.length - 4)]; respawn(b, q.x, q.y + 0.1, q.z, b.yaw); b.hitCd = 0.5; this.camInit = false; this.toast('Back on solid ground'); return;
    }
    const cp = this.cpCur;
    const slotOff = (this.slot - 1) * 1.6;
    let x, y, z, yw = Math.PI;
    if (cp) { x = clamp(cp.x + slotOff, cp.x - cp.w / 2 + 1.5, cp.x + cp.w / 2 - 1.5); y = cp.y + 0.05; z = cp.spawn[2]; }
    else { const s = this.spawnPoint(this.slot); x = s[0]; y = s[1] + 0.02; z = s[2]; yw = s[3]; }
    respawn(b, x, y, z, yw); if (this.meta.city && !cp) this.camYaw = yw - Math.PI;
    this.rs++;
    A.sfx.respawn();
    const f = $('flash'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 60);
    this.particles.emit(x, y + 0.8, z, 30, { rainbow: true, speed: 3, up: 3, life: 0.8, size: 0.3 });
    this.camInit = false; // snap camera behind
    this.camYaw = 0;
  }

  checkpoints(b) {
    const cps = this.world.checkpoints;
    while (this.cpIdx < cps.length && b.z < cps[this.cpIdx].z && b.y > cps[this.cpIdx].y - 2.5 && Math.abs(b.x - cps[this.cpIdx].x) < cps[this.cpIdx].w / 2 + 3) {
      this.cpCur = cps[this.cpIdx]; this.cpIdx++;
      A.sfx.checkpoint(); this.toast('CHECKPOINT!');
      this.particles.emit(b.x, b.y + 1, b.z, 24, { color: '#ffd23f', speed: 3, up: 5, life: 0.8, size: 0.3 });
    }
  }

  // bean-vs-bean collisions: separate (no clipping) + bounce momentum; a diving rival tackles you
  softCollide(b) {
    if (this.finished) return;
    const lim = P.R * 2 + 0.06;
    for (const r of this.remotes.values()) {
      if (!r.has || this.ghost(r) || (r.flags & (8 | 256 | PAX)) || Date.now() - r.rxAt > 500) continue; // never collide with a ghost whose packets stopped (or with somebody sitting in a vehicle)
      const dx = b.x - r.x, dz = b.z - r.z, dy = b.y - r.y;
      if (Math.abs(dy) > P.H * 0.8) continue;
      const d = Math.hypot(dx, dz);
      if (d >= lim) continue;
      let nx, nz;
      if (d > 1e-3) { nx = dx / d; nz = dz / d; } else { const a = b.yaw * 7 + 1; nx = Math.cos(a); nz = Math.sin(a); }
      const pen = lim - d;
      b.x += nx * pen * 0.62; b.z += nz * pen * 0.62;                       // I move out of the way (they do the same on their screen)
      // never stay glued face to face: slide round the other player on the side I'm already leaning to
      { const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), sp = Math.hypot(b.vx, b.vz);
        if (sp > 1 && -(fx * nx + fz * nz) > 0.3) { const tx = -nz, tz = nx; let sg = fx * tx + fz * tz; if (Math.abs(sg) < 0.3) sg = (-fz) * tx + fx * tz || 1; sg = Math.sign(sg); /* head-on: both pass on their own right */ b.x += tx * sg * pen * 0.55; b.z += tz * sg * pen * 0.55; } }
      const rvx = r.vx || 0, rvz = r.vz || 0;
      const vrel = (b.vx - rvx) * nx + (b.vz - rvz) * nz;                    // < 0 = approaching
      if (this.multi && vrel < -1.5) { // I'm running into them: push THEM too (their screen would otherwise never move them)
        const nowMs = performance.now();
        if (!(r.shoveAt > nowMs - 80)) { r.shoveAt = nowMs; app.net.send({ t: 'shove', to: r.id, nx: +(-nx).toFixed(3), nz: +(-nz).toFixed(3), p: +Math.min(12, -vrel).toFixed(1) }); }
      }
      const tNow = performance.now(), fresh = !(r.lastContact > tNow - 150); r.lastContact = tNow; // bounce only on the first touch, not while pushing
      if (vrel < 0 && fresh) {
        const j = -(1 + 0.7) * vrel * 0.5;                                   // bouncy exchange of momentum, half each
        b.vx += nx * j; b.vz += nz * j;
        if (j > 2.5) b.noCtrl = Math.max(b.noCtrl, 0.16);                    // let the bump be felt before steering resumes
        if ((r.flags & 4) && -vrel > 7 && b.hitCd <= 0 && knock(b, nx, nz, 11)) this.bonked('TACKLED!', r.name || '', b);
        else if (-vrel > 6 && b.hitCd <= 0) { A.sfx.land(6); this.particles.emit(b.x - nx * 0.4, b.y + 0.9, b.z - nz * 0.4, 8, { color: '#ffffff', speed: 3, up: 2, life: 0.3, size: 0.25 }); }
      }
    }
  }

  bonked(txt, who, b) {
    A.sfx.bonk(); this.toast(txt + (who ? '  \u2022 ' + who : ''));
    this.particles.emit(b.x, b.y + 1, b.z, 22, { color: '#ffffff', speed: 6, up: 3, life: 0.5, size: 0.3 });
    this.particles.emit(b.x, b.y + 1, b.z, 14, { color: '#ffd23f', speed: 8, up: 4, life: 0.45, size: 0.28 });
  }

  // position snapshot to the other players (also called from a background timer so a slow / hidden window never freezes on everybody else's screen)
  sendSnap() {
    const b = this.me.body; this.sendT = 0; this.lastSend = performance.now();
    const flags = (b.grounded ? 1 : 0) | (b.stun > 0 ? 2 : 0) | (b.dive > 0 ? 4 : 0) | (this.finished ? 8 : 0) | (this.swingT > 0 ? 16 : 0) | (b.shield > 0 ? 32 : 0) | (this.fx.turbo > 0 ? 64 : 0) | (this.swingMega && this.swingT > 0 ? 128 : 0) | (this.drive ? (this.drive.local ? (256 | LOCALCAR) : (this.paxMode ? (PAX | ((this.paxSeat & 3) << PAXSEAT)) : 256) | carFlagBits(this.cars.indexOf(this.drive))) : 0) | (this.an ? this.an.flagBits() : 0) | (b.swim > 0.4 && !this.drive ? 4096 : 0) | (this.hang ? 1048576 : 0) | (this.crouch && !this.drive ? 2097152 : 0) | (this.prone && !this.drive ? 16777216 : 0) | (this.punchT > 0 && !this.drive ? 8388608 : 0) | (this.punchT > 0 && this.kickK && !this.drive ? 4194304 : 0) | (!this.drive && this.mission && this.mission.cs && (this.mission.cs.using || this.mission.cs.reviving) ? USEFLAG : 0);
    app.net.send({ t: 's', x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), r: +Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)).toFixed(2), a: flags, w: this.weaponCode() | (this.phoneOn ? 128 : 0), vm: this.drive && this.drive.local ? this.drive.st.id : 0, sp: +Math.min(99, Math.hypot(b.vx, b.vz)).toFixed(1), ts: app.net.stamp(), rs: this.rs });
  }

  // ---- baseball bat (multiplayer): pushes rivals away, never kills
  swing() {
    if (this.meta.city) return false;
    if (!(this.multi || this.meta.free) || this.over || this.finished || this.levelTime < 0 || this.batCd > 0 || this.healing()) return false;
    const b = this.me.body; if (b.stun > 0) return false;
    this.swingMega = this.fx.mega > 0; if (this.swingMega) this.fx.mega--;
    this.batCd = 1.1; this.swingT = 0.001; this.batPending = true; A.sfx.swing(true);
    return true;
  }
  updateBat(dt, b) {
    if (this.batCd > 0) this.batCd -= dt;
    if (this.swingT > 0) {
      this.swingT += dt / 0.42;
      if (b.stun > 0) { this.swingT = 0; this.batPending = false; }
      else if (this.batPending && this.swingT >= 0.55) { this.batPending = false; this.batHit(b); }
      if (this.swingT >= 1) this.swingT = 0;
    }
  }
  batHit(b) {
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    for (const r of this.remotes.values()) {
      if (!r.has || this.ghost(r) || (r.flags & 8) || Date.now() - r.rxAt > 800) continue;
      const dx = r.x - b.x, dz = r.z - b.z, dy = r.y - b.y, d = Math.hypot(dx, dz);
      if (d > (this.swingMega ? 4.4 : 2.9) || Math.abs(dy) > 1.7 || d < 1e-3) continue;
      if ((dx * fx + dz * fz) / d < 0.1) continue;                        // must be in front of me
      let nx = fx * 0.7 + (dx / d) * 0.3, nz = fz * 0.7 + (dz / d) * 0.3; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      app.net.send({ t: 'bat', to: r.id, nx: +nx.toFixed(3), nz: +nz.toFixed(3), p: this.swingMega ? 2 : 1, ax: +b.x.toFixed(1), az: +b.z.toFixed(1) });
      A.sfx.bonk(); this.toast('BONK!  \u2022 ' + (r.name || ''));
      this.particles.emit(r.x, r.y + 1, r.z, 24, { color: '#ffd23f', speed: 7, up: 4, life: 0.5, size: 0.3 });
      this.particles.emit(r.x, r.y + 1, r.z, 14, { color: '#ffffff', speed: 5, up: 3, life: 0.4, size: 0.25 });
    }
  }
  restoreMission(mesh) { restoreCar(mesh); }
  mapDots() { const o = (this.jang ? [] : [...this.remotes.values()]).filter((q) => q.has).map((q) => ({ x: q.x, z: q.z, color: CHARACTERS[q.info.char].color })); const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.mates) for (const [gid, g] of cs.mates) if (g.has && gid !== -777 && performance.now() - g.at < 9000 && !(this.jang && (!this.jangTeam || g.tm !== this.jangTeam.tm))) o.push(this.jang && g.slot > 0 ? { x: g.x, z: g.z, color: g.slotCol, n: g.slot } : { x: g.x, z: g.z, color: CHARACTERS[(g.c | 0) % CHARACTERS.length].color }); return o; }   // v664: Jang: ONLY my own team's players are on the map (nobody of another team, with or without a droid, in any shape), and my droid is no dot (it has its own green arrow); v236; v648: in Jang a mate is a NUMBERED dot (same number + colour as over his head): teammates on the map (Jang team)
  drawBigMap() { if (!this.minimap) return; this.minimap.jangView = !!this.jang; if (this.jang) { const hp = !!(this.pins && this.pins.has('me')); if (hp !== this._hp2) { this._hp2 = hp; const w = $('bigmap-wrap'); if (w) w.classList.toggle('haspin', hp); } } const bb = this.me.body, drv = this.drive ? this.drive.st : null, px = drv ? drv.x : bb.x, pz = drv ? drv.z : bb.z;
    this.minimap.drawBig($('bigmap'), { x: px, z: pz, yaw: drv ? drv.yaw : bb.yaw }, this.mapDots(), this.mission && this.mission.marks(), this.mission && this.mission.route(), this.wanted && this.wanted.mapInfo()); }
  /* the map pauses the game for this player (alone: the whole game waits; with friends the world goes on and you stand still) */
  toggleMap(on) { if (!this.meta.city) return; const was = this.bigMapOpen; this.bigMapOpen = on === undefined ? !this.bigMapOpen : !!on; if (this.bigMapOpen && !was && this.minimap) this.minimap.bigOpen(); document.body.classList.toggle('big-map', this.bigMapOpen);
    if (this.bigMapOpen && !was) { this.mapLocked = document.pointerLockElement === canvas; try { document.exitPointerLock(); } catch {}   // laptop: give the mouse back (visible cursor, trackpad pinch works)
 if (!this.multi && !this.paused && !this.jang) { this.paused = true; this.pauseAt = performance.now(); this.mapPause = true; } this.drawBigMap(); }
    if (!this.bigMapOpen && was && this.mapLocked && !IS_TOUCH && !this.menuOpen) { this.mapLocked = false; setTimeout(() => tryLock(), 60); }
    if (!this.bigMapOpen && was && this.mapPause) { this.mapPause = false; if (this.paused && !this.menuOpen) { this.t0 += performance.now() - this.pauseAt; this.paused = false; } } }
  /* tap a spot on the map: a blue line along the real roads from here to there (shown on the road, the small map and the big map); tap the pin again to remove it */
  setWaypoint(x, z) { if (!this.meta.city) return; if (this.nav && Math.hypot(this.nav.x - x, this.nav.z - z) < 14 / Math.max(1, (this.minimap && this.minimap.bz ? this.minimap.bz.z : 1))) { this.clearWaypoint(); return; }
    this.nav = { x, z, pts: null, t: 0 }; if (!this.navUpdate()) { this.nav = null; this.toast('NO ROAD GOES THERE'); } else A.sfx.click(); }
  /* v410 TEAM PIN (Jang): tap the big map to drop a flag; your teammates see it on their minimap, big map and in the world as 'PIN - YOUR NAME' with the distance. Tap near your own pin to take it away. One pin per player. */
  refreshPins() { const l = [...(this.pins || new Map()).values()]; if (this.minimap) this.minimap.pins = l; const cs = this.mission && this.mission.cs; if (cs && cs.setPins) cs.setPins(l); }
  clearPin() { const mine = this.pins && this.pins.get('me'); if (mine) this.setPin(mine.x, mine.z); }   // v482: the REMOVE PIN button
  setPin(x, z) {
    this.pins = this.pins || new Map(); const mine = this.pins.get('me'), k = Math.max(1, this.minimap && this.minimap.bz ? this.minimap.bz.z : 1), T = this.jangTeam, net = T && T.net;
    if (mine && Math.hypot(mine.x - x, mine.z - z) < 16 / k) { this.pins.delete('me'); if (net) net.send({ t: 'cpin', on: 0 }); pinFlag('\u{1F6A9}\u2715'); }
    else { this.pins.set('me', { id: 'me', x, z, nm: 'YOU', me: true, col: '#e11d48' }); if (net) net.send({ t: 'cpin', on: 1, x: +x.toFixed(1), z: +z.toFixed(1) }); pinFlag('\u{1F6A9}'); A.sfx.click(); }
    this.refreshPins(); }
  onPin(m) {
    this.pins = this.pins || new Map(); if (!m.on) { this.pins.delete(m.id); this.refreshPins(); return; }
    const nm = String(m.nm || 'TEAMMATE').toUpperCase().slice(0, 14); this.pins.set(m.id, { id: m.id, x: m.x, z: m.z, nm, col: CHARACTERS[(m.c | 0) % CHARACTERS.length].color }); this.refreshPins();
    pinFlag('\u{1F6A9} ' + nm.slice(0, 8)); A.sfx.click(); }
  clearWaypoint() { this.nav = null; if (this.minimap) this.minimap.nav = null; this.navHide(); }
  navHide() { if (!this.navMesh) return; this.scene.remove(this.navMesh); this.navMesh.geometry.dispose(); this.navMesh.material.dispose(); this.navMesh = null; }
  navUpdate() {
    const n = this.nav; if (!n) return false; const bb = this.me.body, drv = this.drive ? this.drive.st : null, px = drv ? drv.x : bb.x, pz = drv ? drv.z : bb.z;
    if (Math.hypot(n.x - px, n.z - pz) < 12) { this.clearWaypoint(); this.toast('YOU HAVE ARRIVED'); return true; }
    const pts = findRoute(px, pz, n.x, n.z); if (!pts) return false; n.pts = pts; n.t = 0; if (this.minimap) this.minimap.nav = { x: n.x, z: n.z, pts };
    /* the blue ribbon on the road: the first 320 m of the way */
    const P = []; let acc = 0; for (let i = 1; i < pts.length && acc < 320; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / 2.5)); for (let j = 0; j < k; j++) P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); acc += L; } P.push(pts[Math.min(pts.length - 1, pts.length - 1)]);
    this.navHide(); if (P.length < 2) return true; const ter = this.info.track && this.info.track.terrain ? this.info.track.terrain : () => 0, W = 0.75, pos = [], idx = [];
    for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const y = ter(P[i][0], P[i][1]) + 0.2; pos.push(P[i][0] - dz * W, y, P[i][1] + dx * W, P[i][0] + dz * W, y, P[i][1] - dx * W); if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#2f8cff', side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.renderOrder = 5; m.frustumCulled = false; this.scene.add(m); this.navMesh = m; return true; }
  /* v323: walking UP a flight (steps under the feet, rising): plays Mixamo 'Walking Up The Stairs' */
  jangStairs(b, dt) { const cs = this.mission && this.mission.cs; const py = this._sy; this._sy = b.y; if (!cs || !cs.on || this.drive || !b.grounded || py === undefined || dt <= 0 || dt > 0.25) return false; if ((b.y - py) / dt < 0.5) return false;
    try { const Lm = cmbLayout(), x = b.x - CMB.x, z = b.z - CMB.z, a = Lm.bucket.get(Math.floor(x / Lm.B) * 4099 + Math.floor(z / Lm.B)); if (a) for (const q of a) if (q.k === 'step' && x > q.x0 - 0.05 && x < q.x1 + 0.05 && z > q.z0 - 0.05 && z < q.z1 + 0.05 && Math.abs(b.y - q.y1) < 0.45) return true; } catch (e) { /* noop */ } return false; }
  /* v596 TOWER STAIRS: on a step of a tower (the round concrete towers and the watch towers) while the body really goes DOWN = slide mode (this._slide, held 0.3 s so a hop between steps does not drop it); really going UP = this._upSt (a sprint climbs faster). Read by the speed code on the NEXT frame. */
  stairMode(b, dt) {
    const cs = this.mission && this.mission.cs, py = this._tsY; this._tsY = b.y;
    if (!this.jang || !cs || !cs.on || cs.dropping || this.drive || this.ladR || this.zipR || this.downed || !b.grounded || py === undefined || !(dt > 0) || dt > 0.25) { this._slideT = (this._slideT || 0) - dt; this._upT = (this._upT || 0) - dt; }
    else { const vy = (b.y - py) / dt;
      if (vy < -0.4 || vy > 0.4) { try { const Lm = cmbLayout(), x = b.x - CMB.x, z = b.z - CMB.z, a = Lm.bucket.get(Math.floor(x / Lm.B) * 4099 + Math.floor(z / Lm.B)); let st = false;
          if (a) for (const q of a) if (q.k === 'step' && x > q.x0 - 0.05 && x < q.x1 + 0.05 && z > q.z0 - 0.05 && z < q.z1 + 0.05 && Math.abs(b.y - q.y1) < 0.45) { st = true; break; }
          let tw = false; if (st) { for (const t of Lm.towers || []) if (Math.hypot(x - t.x, z - t.z) < TW.O + 0.3 && b.y < t.py - 0.4 && b.y > t.gy - 0.5) { tw = true; break; }
            if (!tw) for (const t of Lm.wtowers || []) if (Math.hypot(x - t.x, z - t.z) < 9.5 && b.y > t.gy + 0.35 && b.y < t.fy + 0.3) { tw = true; break; } }
          if (st && tw) { if (vy < 0) this._slideT = 0.3; else this._upT = 0.25; } } catch (e) { /* noop */ } }
      this._slideT = (this._slideT || 0) - dt; this._upT = (this._upT || 0) - dt; }
    this._slide = this._slideT > 0; this._upSt = this._upT > 0 && !this._slide; }
  startZip() {   // v329: F at the end of the tower ledge: hang on the cable and slide down to the Sada Ghar roof
    const cs = this.mission && this.mission.cs, Z = cmbLayout().zip; if (!Z || this.zipR || this.drive || this.over || !cs || cs.down || cs.dropping) return false;
    const b = this.me.body; this.crouch = false; this.prone = false; this.vlt = null; this.syncAct && this.syncAct();
    this.zipR = { t: 0, dur: Math.max(3, Z.len / 16), Z }; b.vx = b.vz = b.vy = 0; this.toast && this.toast('Press JUMP to let go', 2); return true; }
  rideZip(dt, inp, b) {
    const R = this.zipR, Z = R.Z; R.t += dt; const k = Math.min(1, R.t / R.dur), e = k * k * (3 - 2 * k);
    const cx = Z.ax + (Z.bx - Z.ax) * e, cz = Z.az + (Z.bz - Z.az) * e, cy = Z.ah + (Z.bh - Z.ah) * e;
    b.x = CMB.x + cx; b.z = CMB.z + cz; b.y = Z.ay + (Z.by - Z.ay) * Math.max(0, (e * Z.len - 1.4) / (Z.len - 1.4)); const hy = b.y + Z.H; b.vx = b.vz = 0; b.vy = 0; b.grounded = true; b.yaw = Math.atan2(Z.bx - Z.ax, Z.bz - Z.az);
    const cs = this.mission && this.mission.cs, h = cs && cs.zipHandle; if (h) h.position.set(b.x, hy - 0.05, b.z);
    if (k >= 1) { b.y = Z.by; this.zipR = null; if (h) h.position.copy(cs.zipA); return; }
    if (inp.jumpPressed || (cs && (cs.down || cs.hp <= 0))) { this.zipR = null; b.grounded = false; if (h) h.position.copy(cs.zipA); } }
  /* v503 TOWER LADDERS: F / tap CLIMB at a ladder foot (up) or at the edge of a hatch (down). While on the ladder W / joystick forward (towards the wall) climbs, back goes down, JUMP lets go. The top lets you out on the landing, the bottom on the floor. */
  startLadder(L, dir) {
    const cs = this.mission && this.mission.cs; if (!L || this.ladR || this.zipR || this.drive || this.over || !cs || cs.down || cs.dropping) return false;
    const b = this.me.body; this.crouch = false; this.prone = false; this.vlt = null; this.aiming = false; this.syncAct && this.syncAct();
    this.ladR = { L, y: dir === 'down' ? L.y1 - 0.5 : L.y0 + 0.02, v: 0 }; b.vx = b.vz = b.vy = 0; this.toast && this.toast(dir === 'down' ? 'Going down - S / joystick back. JUMP to let go' : 'W / joystick forward to climb. JUMP to let go', 2.5); return true; }
  rideLadder(dt, inp, b) {
    const R = this.ladR, L = R.L, cs = this.mission && this.mission.cs; const w = inp.mx * L.dx + inp.mz * L.dz, want = w > 0.3 ? 1 : w < -0.3 ? -1 : 0;
    /* v599: Shift (laptop) / a full stick (phone) climbs the ladder about 1.7 x faster; going DOWN is a quick fast-rope drop (about 7.5 m/s, 9.5 sprinting) with a whoosh instead of rung by rung - the hands stay on the rails */
    const spr = (keys.has('ShiftLeft') || keys.has('ShiftRight')) || (!!(touch.x || touch.y) && Math.abs(w) > 0.82);
    const sl = want < 0, spd = sl ? (spr ? 9.5 : 7.5) : spr ? 5.1 : 3.0;
    R.v += (want - R.v) * Math.min(1, dt * 10); R.y += want * spd * dt; R.slide = sl; R.fast = !sl && spr && want > 0;
    if (sl) { R.wh = (R.wh || 0) - dt; if (R.wh <= 0) { R.wh = 0.4; try { A.sfx.swing(false); } catch (e) { /* noop */ } } }
    const ox = (x, z) => { b.x = CMB.x + x; b.z = CMB.z + z; };
    if (R.y >= L.y1) { ox(L.ex, L.ez); b.y = L.y1 + 0.02; b.vx = b.vz = b.vy = 0; b.grounded = true; this.ladR = null; return; }
    if (R.y <= L.y0 && want < 0) { ox(L.fx, L.fz); b.y = L.y0 + 0.02; b.vx = b.vz = b.vy = 0; b.grounded = true; this.ladR = null; return; }
    R.y = Math.max(L.y0, R.y); ox(L.tw.x + L.dx * 3.3, L.tw.z + L.dz * 3.3); b.y = R.y; b.vx = b.vz = b.vy = 0; b.grounded = true; b.yaw = L.phi;
    if (inp.jumpPressed || (cs && (cs.down || cs.hp <= 0))) { this.ladR = null; ox(L.tw.x + L.dx * 3.0, L.tw.z + L.dz * 3.0); b.grounded = false; b.vx = -L.dx * 1.5; b.vz = -L.dz * 1.5; b.vy = 1.5; } }
  toggleCrouch() { if (this.over || this.drive || this.downed) return; if (this.prone) { this.prone = false; this.crouch = true; } else this.crouch = !this.crouch; this.syncAct(); }
  toggleProne() { if (this.over || this.drive || !this.meta.city || this.downed) return; this.prone = !this.prone; if (this.prone) { this.crouch = false; this.aiming = this.aiming && !!this.weapon; } this.syncAct(); }
  // equip one weapon by name ('fist' | 'bat' | 'pistol' | 'ak') - only if it is owned
  equip(k) { if (this.over || (this.drive && (!this.paxMode || k === 'grenade' || k === 'bat')) || !this.wallet || this.downed) return false; if (k !== 'grenade') this.heldThrow = null; this.telescope = false; const w = k === 'fist' ? null : k; if (w && !this.wallet.owns(w) && !(w === 'grenade' && (this.heldThrow === 'smoke' || this.heldThrow === 'molotov' || this.heldThrow === 'shield') && this.heldCount() > 0)) return false; this.weapon = w;   /* v578: a SMOKE or a MOLOTOV alone (no frag grenade in the bag) could not be taken in the hand: key 3 / tapping slot 3 only showed the toast */ if (!w || w === 'bat' || w === 'grenade') { this.aiming = false; this.aimT = 0; } this.reloadT = 0; this.syncAct(); return true; }
  // PUBG style weapon wheel: a ring of the four weapons round the middle of the screen; tap one to swap at once
  toggleWheel(force) {
    const el = $('wheel'); if (!el || !this.wallet) return; const open = force === undefined ? el.classList.contains('hidden') : !!force;
    if (!open || this.drive || this.over) { el.classList.add('hidden'); el.innerHTML = ''; this.wheelOpen = false; return; }
    const vm = Math.min(window.innerWidth, window.innerHeight), ws = Math.max(66, Math.min(112, vm * 0.23)), cur = this.weapon || 'fist';
    // the wheel sits right beside the weapon button (2 x 2, tight), so the thumb barely moves
    let cx = window.innerWidth * 0.8, cy = window.innerHeight / 2; { const wb = $('a-weapon'), r = wb && wb.getBoundingClientRect(); if (r && r.width > 4) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; } }
    el.style.setProperty('--ws', ws + 'px'); el.innerHTML = ''; el.classList.remove('hidden'); this.wheelOpen = true;
    const NAMES = { fist: 'FISTS', bat: 'BAT', pistol: 'PISTOL', ak: 'AK-47', sniper: 'SNIPER', grenade: 'x' + this.wallet.nades, revolver: 'REVOLVER', smg: 'SMG', m4: 'M4', ak49: 'AK-49', shotgun: 'SHOTGUN' };
    const SLOTS = ['fist', 'bat', 'pistol', 'ak', 'sniper', 'grenade', ...['revolver', 'smg', 'm4', 'ak49', 'shotgun'].filter((x) => this.wallet.owns(x))], ROWS = Math.ceil(SLOTS.length / 2);
    SLOTS.forEach((k, i) => {
      const owned = k === 'fist' || this.wallet.owns(k), W = WEAPONS[k], s = document.createElement('button'), col = i % 2, row = i >> 1, gap = 6;
      let px = cx - ws * 0.62 - col * (ws + gap), py = cy + (row - (ROWS - 1) / 2) * (ws + gap);
      px = Math.max(ws / 2 + 4, Math.min(window.innerWidth - ws / 2 - 4, px)); py = Math.max(ws / 2 + 4, Math.min(window.innerHeight - ws / 2 - 4, py));
      s.className = 'ws' + (cur === k ? ' sel' : '') + (owned ? '' : ' lock'); s.style.left = Math.round(px) + 'px'; s.style.top = Math.round(py) + 'px';
      s.innerHTML = (WEAPON_ICON[k] || WEAPON_ICON[wcls(k)]) + '<small>' + (owned ? (W && !W.melee ? this.wallet.mag(k) + '/' + this.wallet.reserve(k) : NAMES[k]) : 'LOCKED') + '</small>';
      const pick = (e) => { e.preventDefault(); e.stopPropagation(); if (!owned) return; this.equip(k); A.sfx.click(); this.toggleWheel(false); };
      s.addEventListener('pointerdown', pick); el.appendChild(s);
    });
    const hub = null;
    el.onpointerdown = (e) => { if (e.target === el) { e.preventDefault(); this.toggleWheel(false); } };
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ }
  }
  // the announcer says the name of the weapon each time it changes (first look at the start is silent)
  weaponVoice() {
    const k = this.weapon || 'fist'; if (this._wv === undefined) { this._wv = k; return; } if (k === this._wv) return; this._wv = k;
    if (loadScreen.visible || (this.jang && this.mission && this.mission.cs && (this.mission.cs.gate || this.mission.cs.dropping))) return;   /* v375: a weapon swap made by the game itself while loading / in the plane (the match resets you to your fists) must not shout 'FIST' = the stray punch sound at start */
    if (this.over || this.finished) return; try { A.voice.weapon(k); } catch { /* noop */ }
  }
  cycleWeapon() { if (this.over || (this.drive && !this.paxMode) || !this.wallet || this.downed) return; this.telescope = false; const L = this.wallet.cycle(), i = Math.max(0, L.indexOf(this.weapon)); this.weapon = L[(i + 1) % L.length]; if (!this.weapon || this.weapon === 'bat' || this.weapon === 'grenade') { this.aiming = false; this.aimT = 0; } this.reloadT = 0; this.syncAct(); }
  scopeMax() { if ((this.telescope && this.weapon !== 'sniper') || !this.jang) return SCOPE_FOV.length - 1; const cb = this.wallet && this.wallet.cb; return cb && cb.inv && cb.inv.sscope > 0 ? SCOPE_FOV.length - 1 : 1; }   // v251: in Jang the Kar98 zooms only a little until you carry a TELESCOPE
  isTalking(id) { try { return !!(voice && voice.speaking && voice.speaking.has(id)); } catch (e) { return false; } }   // v565: is this player's mic live right now (the squad bars light the mic icon)
  adsFov(w) { const cs = this.mission && this.mission.cs; return cs && cs.sc4On && cs.sc4On() && RSCOPE.has(w) && !(this.scopeOff && this.scopeOff[w]) ? 16 : cs && cs.sc2On && cs.sc2On() && RSCOPE.has(w) && !(this.scopeOff && this.scopeOff[w]) ? 31 : (ADS_FOV[w] || ACOG_FOV); }   /* v866: a fitted 2x scope: 62 / 2 */   // v712: a fitted 4x scope narrows the rifle's aim view to 4x (62 / 16)
  toggleRScope() { const w = this.weapon; if (!this.jang || !RSCOPE.has(w) || this.over) return; const so = this.scopeOff || (this.scopeOff = {}); so[w] = !so[w]; A.sfx.click(); this.toast(so[w] ? 'SCOPE OFF - open sights' : 'SCOPE ON'); try { this.me.model.group.traverse((o) => { if (o.name === 'ACOG') o.visible = !so[o.userData.kind]; }); } catch (e) { /* model not ready */ } this._rsK = ''; this.syncAct && this.syncAct(); }   // v481: take the rifle scope off / put it back (PUBG: an attachment)
  zoomScope(d) { if (!this.scoped || this.acog) return; const n = clamp((this.scopeLvl || 0) + d, 0, this.scopeMax()); if (n !== this.scopeLvl) { this.scopeLvl = n; A.sfx.click(); } const el = $('sz-lvl'); if (el) el.textContent = 'x' + (62 / SCOPE_FOV[n]).toFixed(1); }
  aimHold(on) { if (this.over || (this.drive && !this.paxMode) || this.downed || (on && this.burnT > 0) || !this.weapon || this.weapon === 'bat' || this.weapon === 'grenade' || (on && this.mission && this.mission.freeze)) return; if (this.aiming !== !!on) { this.aiming = !!on; this.aimT = 0; this.syncAct(); } }
  toggleAim() { if (this.over || (this.drive && !this.paxMode) || this.downed || (!this.aiming && this.burnT > 0) || !this.weapon || this.weapon === 'bat' || this.weapon === 'grenade' || (!this.aiming && this.mission && this.mission.freeze)) return; this.aiming = !this.aiming; this.aimT = 0; this.syncAct(); }
  get aimOn() { return !!this.weapon && this.weapon !== 'bat' && this.weapon !== 'grenade' && (this.aiming || this.aimT > 0); }
  syncAct() { { const sb = $('a-sight'); if (sb) { const on = !!(this.jang && RSCOPE.has(this.weapon) && !this.over && !this.drive), off = !!(this.scopeOff && this.scopeOff[this.weapon]); sb.classList.toggle('show', on); const t = off ? 'IRON' : 'RED DOT'; if (sb.dataset.t !== t) { sb.dataset.t = t; sb.innerHTML = '<b>' + t.replace(' ', '<br>') + '</b>'; } sb.classList.toggle('on', off); } } { const cb = $('a-crouch'), pr = $('a-prone'); if (cb) cb.classList.toggle('on', !!this.crouch && !this.prone); if (pr) pr.classList.toggle('on', !!this.prone); } { const ab = $('a-aim'); if (ab) { ab.classList.toggle('on', !!this.aiming); ab.classList.toggle('gunned', isGun(this.weapon)); } } const wb = $('a-weapon'); if (wb) wb.innerHTML = wIcon(this.weapon || 'fist');
    { const pb = $('a-punch'); if (pb) { const gun = this.armedNow(); if (pb.dataset.gun !== (gun ? '1' : '0')) { if (!pb.dataset.fist) pb.dataset.fist = pb.innerHTML; pb.dataset.gun = gun ? '1' : '0'; pb.classList.toggle('gun', gun); pb.innerHTML = gun ? BULLET_ICON + '<i>FIRE</i>' : pb.dataset.fist; pb.title = gun ? 'Fire (click / F)' : 'Punch (F)'; pb.setAttribute('aria-label', gun ? 'Fire' : 'Punch'); } } } const ab = $('a-aim'); if (ab) { ab.classList.toggle('on', !!this.aiming); ab.style.opacity = this.weapon && this.weapon !== 'bat' ? '' : '0.35'; } this.updateAmmoHud(); this.glSync && this.glSync(); const c = $('a-crouch'); if (c) c.classList.toggle('on', !!this.crouch); }
  pedHitMe(p) {   // a pedestrian who fights back lands a punch on me
    const b = this.me.body; if (this.drive || b.stun > 0 || b.immune > 0) return;
    const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (knock(b, dx / d, dz / d, 7)) { b.vy = 2; b.stun = 0.4; this.crouch = false; A.sfx.bonk(); A.voice.pain(0.7); this.shake = Math.max(this.shake || 0, 0.2); this.particles.emit(b.x, b.y + 1.2, b.z, 8, { color: '#ffffff', speed: 3, up: 2, life: 0.3, size: 0.25 }); }
  }
  // ================= CITY ECONOMY: money, weapons, the weapon store, traffic jacking, selling cars =================
  initCityEconomy(info, scene) {
    this.wallet = new Wallet(); this.wallet.on = (n) => this.moneyPop(n);
    this.jack = null; this.fireCd = 0; this.reloadT = 0; this.aimT = 0; this.fireHeld = false; this.lightsOn = false; this.sellT = 0; this.onArms = false; this.shopClosed = false; this.tracers = [];
    this.tai = info.tai || null; this.remoteAims = new Map(); this.honkOut = []; this.netAims = []; this.netPersons = [];
    if (info.trafficCtx === undefined) info.trafficCtx = { me: null, carSt: null, cars: [], aim: null, honk: (c) => this.aiHonk(c), driverOut: (c, m) => this.driverOut(c, m) };
    this.moneyEl = $('hud-money'); if (this.moneyEl) this.moneyEl.classList.remove('hidden');
    this.setupShopUI(); this.moneyPop(0); this.updateAmmoHud();
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); m.visible = false; scene.add(m); this.tracers.push({ m, t: 0 }); }
    { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.25, 'rgba(255,214,110,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      c.fillStyle = 'rgba(255,236,170,0.95)'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; c.beginPath(); c.moveTo(64 + Math.cos(a - 0.12) * 8, 64 + Math.sin(a - 0.12) * 8); c.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); c.lineTo(64 + Math.cos(a + 0.12) * 8, 64 + Math.sin(a + 0.12) * 8); c.fill(); }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sp.visible = false; scene.add(sp); this.mflash = { sp, t: 0 }; }   // v302: a real MUZZLE FLASH at the barrel for two frames on every shot
  }
  earn(n, why) { if (this.jang) return; if (this.wallet && n) this.wallet.add(n, why); }   // v247: no money in Jang
  moneyPop(n) {
    const el = this.moneyEl; if (!el) return; const b = el.querySelector('b'), i = el.querySelector('i');
    b.textContent = fmtMoney(this.wallet.money);
    if (n) { i.textContent = (n > 0 ? '+' : '-') + fmtMoney(Math.abs(n)); i.classList.toggle('neg', n < 0); i.classList.add('pop'); clearTimeout(this.popT); this.popT = setTimeout(() => i.classList.remove('pop'), 1700); if (n > 0) A.sfx.cash && A.sfx.cash(); }
    if (this.shopOpen) this.renderShop();
  }
  armedNow() { const w = this.weapon, W = w && WEAPONS[w]; if (!W || W.melee || W.grenade || !isGun(w) || !this.wallet) return false; return (this.wallet.mag(w) + this.wallet.reserve(w)) > 0; }   // v176: the bullet shows only while a gun WITH ammo is in hand; otherwise the button is the fist
  updateAmmoHud() {
    { const ar = this.armedNow(), pb0 = $('a-punch'); document.body.classList.toggle('armed', ar); if (pb0 && pb0.dataset.gun !== undefined && pb0.dataset.gun !== (ar ? '1' : '0')) this.syncAct(); }
    const el = $('hud-ammo'); if (!el) return; const w = this.weapon, W = w && WEAPONS[w];
    if (this.reloadT > 0 && W) { el.textContent = 'RELOADING'; el.classList.remove('hidden'); }
    else if (this.glOn && GL_GUNS.has(w)) { el.textContent = 'GRENADE LAUNCHER  x' + this.glNades(); el.classList.remove('hidden'); }
    else if (W && W.grenade) { el.textContent = 'GRENADES  x' + this.wallet.nades; el.classList.remove('hidden'); }
    else if (W && !W.melee) {   /* v858: a BIG counter for every gun: the bullets left in the magazine in large numbers, the spare bullets beside it and how many MAGAZINES that is (low = orange, empty = red) */
      const mg = this.wallet.mag(w), rs = this.wallet.reserve(w), cap = Math.max(1, (this.wallet.cap && this.wallet.cap(w)) || W.mag || 1), mags = this.wallet.kit ? '\u221e' : (rs < cap ? (rs > 0 ? 1 : 0) : Math.floor(rs / cap) + (rs % cap ? '+' : '')), cal = this.jang && CMB_AMMO_OF[w] ? CMB_AMMO_CAL[CMB_AMMO_OF[w]] : '';
      el.innerHTML = '<div class="am-r"><b class="am-n' + (mg <= 0 ? ' z' : mg <= Math.ceil(cap * 0.25) ? ' low' : '') + '">' + mg + '</b><i class="am-s">/ ' + (this.wallet.kit ? '\u221e' : rs) + '</i></div><div class="am-m' + (rs <= 0 && !this.wallet.kit ? ' z' : '') + '">' + (rs <= 0 && !this.wallet.kit ? 'NO SPARE MAGS' : mags + (mags === 1 ? ' MAG' : ' MAGS')) + (cal ? ' \u00b7 ' + cal : '') + '</div>'; el.classList.remove('hidden'); } else el.classList.add('hidden');   /* v694: the caliber of the gun in hand */
  }
  // ================= SHARED CITY (multiplayer) =================
  // The room host simulates the pedestrians and the traffic and streams them (6 times a second); the other players show them as puppets and
  // send what they do to them (punch, shot, horn, carjack) to the host as 'ev' events. Weapons and stolen cars travel in the position snapshots.
  weaponCode() { const wn = this.drive ? null : this.weapon; const wk = wn ? wcls(wn) : wn; return (wk === 'sniper' ? 3 | 16 : wk === 'grenade' ? 16 : WNAME.indexOf(wk) & 3) | (this.aimOn && !this.drive ? 4 : 0) | (this.lightsOn && this.drive ? 8 : 0) | (this.pouring() ? 8 : 0) | (this.healing() ? (this.mission.cs.using ? HEALK[this.mission.cs.using.k] || 0 : 2) << 5 : 0); }
  inCover() { const b = this.me && this.me.body, cs = this.mission && this.mission.cs; if (!b || !cs || !cs.on) return false; if (this.ladR) return true; try { const L = cmbLayout(), x = b.x - CMB.x, z = b.z - CMB.z; for (const t of L.towers || []) if (Math.hypot(x - t.x, z - t.z) < TW.S2 + 0.8 && b.y < t.py + 1.5) return true; return underRoof(L, x, z, b.y); } catch (e) { return false; } }   /* v527: inside a tower shaft / under a roof or floor: no look-down extension and no lean (the camera went out through the wall) */
  pmax() { if (!this.jang) return 1.25; const b = this.me && this.me.body; if (b && this.world && this.world.terrain && b.y - this.world.terrain(b.x, b.z) > 3 && !this.inCover()) return 1.48; if (this._edgeK > 0.3) return 1.48; if (this._wallAh) return 1.4; return 1.0; }   /* v596 PUBG look-down: on a roof / tower edge the view may go almost straight down (86 deg, was 74) and on the ground next to a wall / ledge up to 80 deg (was 57), so the crosshair reaches the FOOT of the wall; the look-down stays 57 deg in the open and nothing above 57 deg changes anywhere else */   /* v523: Jang look-down limit ~57 deg on the ground, ~74 deg on a roof / tower so you can shoot the bot standing at the foot of your own building */
  footLift(b) {   // v516: walking UP a slope the toes dug into the hill (the body is upright, the ground leans): lift the model by the rise in front of the feet (drawing only)
    const T = this.world && this.world.terrain; let k = 0;
    if (T && this.meta.city && b.grounded && !this.drive) { const th = T(b.x, b.z); if (Math.abs(b.y - th) < 0.35) { const f = 0.5, ah = T(b.x + Math.sin(b.yaw) * f, b.z + Math.cos(b.yaw) * f); k = Math.max(0, Math.min(0.28, (ah - th) * 0.9)); } }
    this._fl = (this._fl || 0) + (k - (this._fl || 0)) * 0.25; return this._fl; }
  pourFx(m) {   // v706: the thin stream of oil drops from the spout of the can in the hand (mine and everybody else's)
    try { const ch = m && m.ch, c = ch && ch._can, W = ch && ch.wmesh && ch.wmesh.hoil; if (!c || !W || !W.visible || !(ch._pourK > 0.6) || !this.particles) return; m.group.updateMatrixWorld(true); const sp = c.userData.spout; if (!sp) return; const v = sp.getWorldPosition(this._pv || (this._pv = new THREE.Vector3())); this.particles.emit(v.x, v.y, v.z, 1, { color: '#7a4f18', speed: 0.5, up: -0.4, life: 0.5, size: 0.07, gravity: 8, spread: 0.06 }); } catch (e) { /* noop */ }
  }
  flaring() { const cs = this.mission && this.mission.cs; return !!(cs && cs.flareHold > 0 && !this.drive); }   // v727: the flare gun is in my hand for a moment after the shot
  // v882: the mobile phone (Punjabi GTA only): U or the round button takes it out; shooting, punching, aiming, reloading or being hit puts it away
  phoneToggle() { if (this.jang || this.over || this.downed || !this.meta.city) return; this.phoneOn = !this.phoneOn; if (this.phone) this.phone.show(this.phoneOn, app.name); A.sfx.click(); }
  phoneAway() { if (!this.phoneOn) return; this.phoneOn = false; if (this.phone) this.phone.show(false); }
  phoneAnim() { return this.phoneOn ? { phone: fmtMatch(this.levelTime), weapon: null, aiming: false, shooting: false } : null; }
  phoneTick() {
    if (this.jang || !this.meta.city) return;
    if (!this.phone) this.phone = new PhoneHud(() => this.phoneToggle());
    const b = this.me && this.me.body;
    if (this.phoneOn && (this.over || this.downed || this.punchT > 0 || this.swingT > 0 || this.aiming || this.aimOn || this.reloadT > 0 || (b && b.stun > 0))) this.phoneAway();
    this.phone.visible(!this.over); this.phone.time(fmtMatch(this.levelTime));
  }
  pouring() { const cs = this.mission && this.mission.cs; return !!(cs && cs.oil && cs.oil.pr && !this.drive); }   // v706: pouring petrol (the can is in the hand, the gun is put away)
  healing() { const cs = this.mission && this.mission.cs; return !!(cs && ((cs.using && !cs.using.pz) || cs.reviving) && !this.drive); }   // v515: a heal that is PAUSED (you ran / fired) is not 'healing' - you move and shoot normally
  get downed() { const cs = this.mission && this.mission.cs; return !!(cs && cs.on && cs.down); }   // v396: knocked down: crawl on the knees only
  get simHost() { return !this.multi || !app.room || app.room.hostId === this.localId; }
  evt(o) { if (this.multi && !this.simHost) app.net.send({ t: 'ev', ...o }); }
  remoteCar(r) {   // a stolen traffic car another player is driving: build its model once
    const id = r.vm || 11; if (!r.vcar || r.vcar.st.id !== id) {
      if (r.vcar) this.scene.remove(r.vcar.mesh);
      const mesh = buildCarMesh(id, IS_TOUCH), bh = bodyHalf(mesh); mesh.rotation.order = 'YXZ'; this.scene.add(mesh); const st = newCar(id, r.x, r.z, r.yaw); if (bh) { st.hl = Math.max(st.hl || 0, bh.hl - 0.03); st.hw = Math.max(st.hw || 0, bh.hw - 0.03); } st.local = true; r.vcar = { st, mesh, local: true, remote: true };
    } return r.vcar;
  }
  ghost(r) { const B = this.busy; return !!(B && B.size && B.has(this.localId) !== B.has(r.id)); }   // somebody in a mission while I am not (or the other way round): he is not in my instance
  netWorld(dt) {
    if (!this.multi || !this.peds || !this.tai) return;
    const host = this.simHost; this.peds.puppet = this.tai.puppet = !host;
    const others = [], persons = [];
    for (const r of this.remotes.values()) { if (!r.has || this.ghost(r) || (r.flags & 8) || Date.now() - r.rxAt > 1500) continue; if (!(r.flags & (256 | PAX))) { persons.push({ x: r.x, z: r.z }); others.push({ x: r.x, z: r.z, id: r.id }); } }
    this.peds.others = host ? others : []; this.netPersons = host ? persons : [];
    this.netAims = []; if (host) { const now = performance.now(); for (const [id, a] of this.remoteAims) if (now - a.at < 600) this.netAims.push(a); else this.remoteAims.delete(id); }
    // the aim of a guest: the host's traffic must stop for his gun too
    if (!host) { this.aimSendT = (this.aimSendT || 0) - dt; if (this.aimOn && !this.drive && this.aimSendT <= 0) { this.aimSendT = 0.25; const b = this.me.body; this.evt({ k: 'ai', x: +b.x.toFixed(1), z: +b.z.toFixed(1), dx: +Math.sin(b.yaw).toFixed(2), dz: +Math.cos(b.yaw).toFixed(2) }); } return; }
    this.streamT = (this.streamT || 0) - dt; if (this.streamT > 0) return; this.streamT = 0.17;
    app.net.send({ t: 'pd', d: this.peds.snapshot(), lt: +this.levelTime.toFixed(2) });
    const hk = this.honkOut; this.honkOut = []; app.net.send({ t: 'tf', d: this.tai.snapshot(), h: hk.length ? hk.slice(0, 3) : undefined });
  }
  onWorld(m) {   // a stream from the host
    if (this.simHost) return;
    if (m.t === 'pd') { this.peds.applySnap(m.d); if (typeof m.lt === 'number') { const off = m.lt - this.levelTime; this.pedOff = this.pedOff === undefined || Math.abs(off - this.pedOff) > 2 ? off : this.pedOff + (off - this.pedOff) * 0.2; } } else { this.tai.applySnap(m.d); if (m.h) for (const h of m.h) { const d = Math.hypot(h[0] - this.camera.position.x, h[1] - this.camera.position.z); if (d < 40) A.sfx.honk(); } }
  }
  onEvent(m) {   // host: something a guest did to the shared world
    if (!this.simHost || !this.peds) return; const quiet = () => {};
    switch (m.k) {
      case 'st': this.peds.startle(+m.x, +m.z, Math.min(30, +m.r || 14)); break;
      case 'al': this.peds.alarm(+m.x, +m.z, Math.min(40, +m.r || 14), null, !!m.g); break;
      case 'pu': this.peds.punch(+m.x, +m.z, +m.fx, +m.fz, quiet, Math.min(3, +m.dmg || 1), Math.min(3, +m.reach || 1.85), Number.isInteger(m.i) ? m.i : -1); break;
      case 'ki': { const p = this.peds.byIndex(m.i | 0); if (p) this.peds.kick(p, +m.fx, +m.fz, quiet); break; }
      case 'sh': { this.peds.shoot(+m.ox, +m.oz, +m.fx, +m.fz, Math.min(80, +m.range || 40), Math.min(2, +m.dmg || 1), quiet, Number.isInteger(m.i) ? m.i : -1); const c = this.tai && this.tai.cars[m.c | 0]; if (c && m.c >= 0) { this.tai.hit(c); if (Number.isInteger(m.d) && m.d >= 0 && m.d < 16384) addHit(c.st, m.d); } break; }
      case 'cd': { const c = this.tai && this.tai.cars[m.c | 0]; if (c && Number.isInteger(m.d) && m.d >= 0 && m.d < 16384) { this.tai.hit(c); addHit(c.st, m.d); } break; }
      case 'tj': { const c = this.tai.cars[m.c | 0]; if (c && c.mode === 'drive') this.tai.begin(c); break; }
      case 'tk': { const c = this.tai.cars[m.c | 0]; if (!c || c.mode === 'gone') break; this.tai.take(c); if (!m.e) { const p = this.peds.adopt(+m.x, +m.z, +m.yaw, !!m.b, 'fly', m.l | 0); p.vx = +m.vx || 0; p.vz = +m.vz || 0; this.peds.alarm(+m.x, +m.z, 22, p, true); } break; }
      case 'gb': { const W = WEAPONS.grenade, x = +m.x, z = +m.z; if (!Number.isFinite(x) || !Number.isFinite(z)) break; this.peds.blast(x, z, W.radius, W.dmg, quiet); this.nadeCars(x, z, W.radius, false); break; }   // a guest's grenade blew up: the host's pedestrians and traffic take the damage
      case 'ai': this.remoteAims.set(m.from, { x: +m.x, z: +m.z, dx: +m.dx, dz: +m.dz, at: performance.now() }); break;
    }
  }
  onFx(m) {   // somebody fired: tracer + bang for everybody
    const q = this.tracers.find((t) => t.t <= 0) || this.tracers[0]; if (!q) return; const len = Math.min(60, m.l || 30);
    q.t = 0.07; q.m.visible = true; q.m.position.set(m.x + m.dx * len / 2, m.y, m.z + m.dz * len / 2); q.m.rotation.set(0, Math.atan2(m.dx, m.dz), 0); q.m.scale.set(1, 1, len);
    this.particles.emit(m.x, m.y, m.z, 3, { color: '#ffd23f', speed: 3, up: 0.5, life: 0.12, size: 0.3 });
    { const dd = Math.hypot(m.x - this.camera.position.x, m.z - this.camera.position.z); if (dd < 90) { const v = Math.max(0.15, 1 - dd / 90); A.sfx.rshot(v, m.w === 3); } }
  }
  onPedHit(m) {   // an AI pedestrian the host is fighting punched me
    const b = this.me.body; if (b.hitCd > 0 || this.drive) return; if (knock(b, m.nx, m.nz, 7)) { b.vy = 2; b.stun = 0.4; this.crouch = false; A.sfx.bonk(); this.shake = Math.max(this.shake || 0, 0.2); }
  }
  // ---- traffic: tell the AI where I am and whether I am pointing a gun
  feedTraffic() {
    const ctx = this.info.trafficCtx; if (!ctx) return; const b = this.me.body, d = this.drive;
    ctx.me = d || this.jack ? (this.jack ? { x: b.x, z: b.z } : null) : { x: b.x, z: b.z }; ctx.carSt = d ? d.st : null;
    ctx.cars.length = 0; for (const c of this.cars) ctx.cars.push(c.st);
    ctx.aim = !d && this.aimOn ? { x: b.x, z: b.z, dx: Math.sin(b.yaw), dz: Math.cos(b.yaw) } : null;
    ctx.persons = this.netPersons; ctx.aims = ctx.aim ? [ctx.aim, ...this.netAims] : this.netAims;
    for (const r of this.remotes.values()) if (r.vcar) ctx.cars.push(r.vcar.st);
  }
  aiHonk(c) { if (this.multi) this.honkOut.push([+c.st.x.toFixed(1), +c.st.z.toFixed(1)]); const d = Math.hypot(c.st.x - this.camera.position.x, c.st.z - this.camera.position.z); if (d < 40) A.sfx.honk(); if (this.peds) this.peds.startle(c.st.x, c.st.z, 14); }
  // the driver leaves his car (hands up, scared or angry)
  driverOut(c, mode) {
    if (!this.peds) return; const st = c.st, b = this.me.body, fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), side = ((b.x - st.x) * fz - (b.z - st.z) * fx) >= 0 ? -1 : 1;   // out of the door on the player's side
    const px = st.x - fz * 1.5 * side * -1, pz = st.z + fx * 1.5 * side * -1;
    const dx = px - b.x, dz = pz - b.z, dd = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx, -dz);
    const p = this.peds.adopt(px, pz, Math.atan2(dx, dz), mode === 'fight', mode === 'fight' ? 'fight' : mode, Math.floor(Math.random() * 10));
    if (mode === 'fight') { p.atk = 0.6; } else { p.dx = dx / dd; p.dz = dz / dd; p.yaw = Math.atan2(p.dx, p.dz); p.timer = mode === 'cower' ? 1.6 : 6; }
    void yaw; A.sfx.door(); if (mode !== 'fight') this.peds.voice('scream', p);
  }
  nearestJack(b) { return this.tai && !this.drive && !this.jack && b.stun <= 0 ? this.tai.nearestJack(b.x, b.z) : null; }
  // GTA-style wanted level: report a crime to the police
  crime(kind, x, z) { if (this.jang) return; if (this.mission && (this.mission.mission === 'snipe' || this.mission.mission === 'zombie' || this.mission.mission === 'poli') && this.mission.phase !== 'idle') return; if (this.wanted && this.meta.city && OPT.wanted) { this.wanted.crime(kind, x, z); } }
  startJack(tj) {
    this.crime('jack', tj.st.x, tj.st.z);
    const b = this.me.body, armed = isGun(this.weapon), empty = tj.mode === 'abandoned';
    const dur = empty ? 0.2 : armed ? 0.55 : this.weapon === 'bat' ? 1.0 : 1.5;
    this.jack = { c: tj, t: 0, dur, empty }; b.vx = b.vz = 0; b.yaw = Math.atan2(tj.st.x - b.x, tj.st.z - b.z); this.crouch = false; this.syncAct();
    if (!empty) { this.tai.begin(tj); A.sfx.door(); this.evt({ k: 'tj', c: this.tai.cars.indexOf(tj) }); }
    if (this.peds) { this.peds.alarm(b.x, b.z, 16, null, true); this.evt({ k: 'al', x: +b.x.toFixed(1), z: +b.z.toFixed(1), r: 16, g: 1 }); }
  }
  updateJack(dt, b) {
    const j = this.jack; if (!j) return;
    if (b.stun > 0) { if (!j.empty && j.c.mode === 'struggle') j.c.mode = 'drive'; this.jack = null; return; }
    j.t += dt; b.vx = b.vz = 0;
    if (!j.empty && Math.random() < dt * 5) { this.particles.emit(j.c.st.x, 1.2, j.c.st.z, 2, { color: '#ffffff', speed: 2, up: 1.5, life: 0.3, size: 0.2 }); }
    if (!j.empty && !j.honked && j.t > 0.25) { j.honked = true; A.sfx.honk(); }
    if (j.t >= j.dur) this.finishJack();
  }
  finishJack() {
    const j = this.jack; this.jack = null; if (!j) return; const c = j.c, st = c.st, b = this.me.body;
    if (!j.empty) {   // the driver is dragged out and thrown to the ground; the brave ones get up and fight
      const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), side = ((b.x - st.x) * fz - (b.z - st.z) * fx) >= 0 ? 1 : -1;
      const ex = st.x - fz * side * 1.3, ez = st.z + fx * side * 1.3, eyaw = Math.atan2(b.x - st.x, b.z - st.z) + Math.PI, evx = (st.x - b.x) * 0.5 + (b.z - st.z) * 0.1, evz = (st.z - b.z) * 0.5, look = Math.floor(Math.random() * 10);
      const p = this.multi && !this.simHost ? null : this.peds && this.peds.adopt(ex, ez, eyaw, c.brave, 'fly', look);   // a guest does not create him: the host does (event 'tk') and streams him to everybody
      if (p) { p.vx = evx; p.vz = evz; }
      this.evt({ k: 'tk', c: this.tai.cars.indexOf(c), x: +ex.toFixed(2), z: +ez.toFixed(2), yaw: +eyaw.toFixed(2), b: c.brave ? 1 : 0, l: look, vx: +evx.toFixed(2), vz: +evz.toFixed(2) });
      A.sfx.bonk(); this.shake = Math.max(this.shake || 0, 0.2); this.particles.emit(st.x, 1.3, st.z, 12, { color: '#ffffff', speed: 4, up: 2, life: 0.3, size: 0.25 });
      if (this.peds) this.peds.alarm(st.x, st.z, 22, p, true);
    }
    if (j.empty) this.evt({ k: 'tk', c: this.tai.cars.indexOf(c), e: 1 });
    // the traffic car becomes a real, drivable (and sellable) car at the same place
    const id = st.id, mesh = buildCarMesh(id, IS_TOUCH), bh = bodyHalf(mesh); mesh.rotation.order = 'YXZ'; mesh.position.set(st.x, 0, st.z); mesh.rotation.y = st.yaw; this.scene.add(mesh);
    const st2 = newCar(id, st.x, st.z, st.yaw); st2.y = 0; if (bh) { st2.hl = Math.max(st2.hl || 0, bh.hl - 0.03); st2.hw = Math.max(st2.hw || 0, bh.hw - 0.03); } st2.local = true; st2.stolen = true; if (st.dmg) st2.dmg = st.dmg.slice(); st2.driver = -1; st2.parked = true;
    const car = { st: st2, mesh, local: true }; this.cars.push(car); this.tai.take(c);
    this.toggleCar();
  }
  // ---- selling a stolen car at INTELLIMUM AUTOS: drive onto the ring and stop
  updateSell(dt) {
    const d = this.drive; if (!d || !d.local || this.paxMode) { this.sellT = 0; return; }
    const Z = AUTOS.zone, s = d.st; if (Math.hypot(s.x - Z.x, s.z - Z.z) < Z.r - 1.0 && Math.abs(s.speed) < 2.2) { this.sellT += dt; if (this.sellT > 1.1) this.sellCar(d); } else this.sellT = 0;
  }
  sellCar(c) {
    const price = carPrice(c.st.id, c.st.hp); this.sellT = 0; this.toggleCar(true);
    const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); const r = this.rolling.indexOf(c); if (r >= 0) this.rolling.splice(r, 1); this.scene.remove(c.mesh);
    this.earn(price, 'sale'); A.sfx.pickup(); this.particles.emit(c.st.x, 1.5, c.st.z, 40, { rainbow: true, speed: 4, up: 4, life: 0.8, size: 0.25 });
  }
  // ---- weapons
  updateWeapon(dt, b) {
    this.updateNades(dt, b);
    if (this.fireCd > 0) this.fireCd -= dt; if (this.shootT > 0) this.shootT -= dt;
    if (this.aimT > 0) this.aimT -= dt;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { this.wallet.reload(this.weapon); this.updateAmmoHud(); } }
    if (this.mflash && this.mflash.t > 0) { this.mflash.t -= dt; if (this.mflash.t <= 0) this.mflash.sp.visible = false; }
    for (const q of this.tracers) if (q.t > 0) { q.t -= dt; if (q.t <= 0) q.m.visible = false; else q.m.material.opacity = Math.min(0.9, q.t / 0.05); }
    if (this.recoilAcc > 0.0005) { const r = this.recoilAcc * Math.min(1, dt * 3.2); this.recoilAcc -= r; if (this.fireCd <= 0) this.camPitch = clamp(this.camPitch + r * 0.6, -0.8, this.pmax()); } else this.recoilAcc = 0;   // after the burst the aim settles part of the way back
    if (!this.fireHeld) this._dry = false;   /* v878: FIRE released = the next press may click again */
    if (this.fireHeld && this.weapon && this.weapon !== 'sniper' && isGun(this.weapon) && !(this.fmSingle && this.fmSingle[this.weapon] && WEAPONS[this.weapon].auto)) this.fire();   // hold the fire button: AK and pistol keep firing
    { const cs = this.mission && this.mission.cs, armed = !!(this.weapon && isGun(this.weapon)); this.faceCam = !this.drive && b.stun <= 0 && !(b.swim > 0.3) && !(cs && cs.dropping) && !this.hang && Number.isFinite(this.camYaw) && (this.aimOn || armed || !!(cs && cs.on));   // PUBG: with a gun in hand (and always in the match) the body faces where the camera looks and turns with it; you strafe and back-pedal
      if (this.faceCam) { let d = this.camYaw + Math.PI - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); b.yaw += d * Math.min(1, dt * (this.aimOn || this.fireHeld ? 16 : 11)); } }
  }
  // ---- GRENADES: the throw plays the baked Mixamo clip (nadeThrow standing, nadeToss crouching); the grenade leaves the hand at the clip's release frame, bounces, and blows up 2.6 s later
  heldCount() { const k = this.heldThrow, cb = this.wallet && this.wallet.cb; return k === 'molotov' || k === 'smoke' || k === 'shield' ? ((cb && cb.inv && cb.inv[k]) | 0) : ((this.wallet && this.wallet.nades) | 0); }   // v443: how many of the throwable in the hand are left
  throwNade() {
    if (this.downed) return false;
    if (this.weapon === 'grenade' && this.heldThrow && this.heldThrow !== 'grenade' && !this.nadeKind) this.nadeKind = this.heldThrow;   // v443: the throwable in the hand (molotov / smoke) is thrown with FIRE
    const b = this.me.body, cbk = this.wallet && this.wallet.cb; if (this.nadeT > 0 || this.healing() || !this.wallet || (this.nadeKind === 'smoke' || this.nadeKind === 'molotov' || this.nadeKind === 'shield' ? !(cbk && cbk.inv && cbk.inv[this.nadeKind] > 0) : this.wallet.nades <= 0) || this.drive || b.stun > 0) return false;
    if (this.nadeKind === 'shield' && this._shSt && !this._shSt.ok) { this.toast && this.toast('CAN\u2019T PLACE THE SHIELD HERE - AIM AT FLAT, FREE GROUND', 2); return false; }   /* v782 */
    if (Number.isFinite(this.camYaw)) b.yaw = this.camYaw + Math.PI;
    this.nadeT = 0.001; this.nadeRel = false; this.nadeToss = this.prone ? 4 : this.crouch ? 3 : Math.hypot(b.vx, b.vz) < 1.2 ? 2 : 0; A.sfx.click(); this.punchCd = 0.4;   // 0 = throwing on the move, 1 = crouched toss, 2 = standing throw
    this.nadeCook = !!this.fireHeld && !!(this.mission && this.mission.cs); this.nadeHeld = 0; this.nadeHolding = false;   /* v615: fire button still down = the pin is out and the grenade is COOKED in the cocked hand until the button is released */
    if (this.multi || (this.jangTeam && this.jangTeam.net)) app.net.send({ t: 'gr', k: 0, toss: this.nadeToss, hd: this.nadeCook ? 1 : 0 });   // everybody sees him wind up
    return true;
  }
  /* v615: the throw is cancelled (CANCEL button, knocked down, got in a car): the grenade is NOT used up, the others stop the animation */
  nadeAbort() {
    if (!(this.nadeT > 0) || this.nadeRel) return;
    this.nadeT = 0; this.nadeCook = false; this.nadeHolding = false; this.nadeHeld = 0; this.nadeKind = null; this.fireHeld = false; this.fuseTag(0, null);
    if (this.multi || (this.jangTeam && this.jangTeam.net)) app.net.send({ t: 'gr', k: 2 });
    this.updateAmmoHud();
  }
  /* v615: ONE flight formula for the red line and for the real throw, so the line is always where the grenade goes. A fast, FLAT throw like PUBG (the line is nearly straight and only bends over the last part), the arc only rises for a far or high target. */
  nadeFlight(x, y, z, tg) {
    const dx = tg.x - x, dz = tg.z - z, d = Math.max(1.5, Math.hypot(dx, dz));
    if (tg.win) { const B = tg.win.B, se = this.rectEntry(x, z, tg.x, tg.z, CMB.x + B.x, CMB.z + B.z, B.w / 2, B.d / 2); if (se !== null) { const f = this.nadeThrough(x, y, z, dx / d, dz / d, se * d, tg.win.wy, d, tg.y); if (f) return f; } }   /* v856: through the window of an upper storey */
    const T = this.mission && this.mission.cs ? clamp(0.4 + d * 0.02 + Math.max(0, tg.y - y) * 0.06, 0.5, 1.4) : clamp(0.45 + d * 0.03 + Math.max(0, tg.y - y) * 0.07, 0.5, 1.9);   // Jang only: the flat PUBG throw
    let TT = Math.max(T, tg.TT0 || 0);   /* v856: TT0 = a higher arc asked for by the roof test throw */
    if (this.mission && this.mission.cs && this.world.terrain) {   /* v631 (Jang): HILLS. The flat throw is a plain parabola, so throwing up a slope (or over a crest) the red line ran INSIDE the hill and the real grenade hit the slope right in front of you. The arc now gets higher (longer flight) until every point of it clears the ground by 25 cm; line and throw use this same function. */
      const TF = this.world.terrain; for (let it = 0; it < 7; it++) {
        const vyy = (tg.y + 0.07 - y + 0.5 * 18 * TT * TT) / TT; let ok = true;
        for (let i = 1; i <= 12 && ok; i++) { const u = i / 14 * TT, px = x + dx / TT * u, pz = z + dz / TT * u; if (y + vyy * u - 9 * u * u < TF(px, pz) + 0.25) ok = false; }
        if (ok) { if (it > 0) { let lo = Math.min(2.8, TT / 1.14), hi = TT; const clr = (T2) => { const v2 = (tg.y + 0.07 - y + 0.5 * 18 * T2 * T2) / T2; for (let i = 1; i <= 12; i++) { const u = i / 14 * T2, px = x + dx / T2 * u, pz = z + dz / T2 * u; if (y + v2 * u - 9 * u * u < TF(px, pz) + 0.25) return false; } return true; }; for (let r = 0; r < 7; r++) { const mid = (lo + hi) / 2; if (clr(mid)) hi = mid; else lo = mid; } TT = hi; } break; }   /* v760: the flight time grows SMOOTHLY (it used to jump in steps of 14%: the red arc rose and then suddenly dropped near the far end) */
        TT = Math.min(2.8, TT * 1.14); }
    }
    if (tg.roof && this.mission && this.mission.cs) {   /* v787 ROOFTOP: the arc must come down ONTO the roof: over the wall and the parapet (1.2 m over the roof) at every point that is above the building, so the flight gets higher / longer until it does */
      const B = tg.roof, bx = CMB.x + B.x, bz = CMB.z + B.z, hw = B.w / 2 + 0.3, hd = B.d / 2 + 0.3, ok2 = (T2) => { const v2 = (tg.y + 0.07 - y + 0.5 * 18 * T2 * T2) / T2; for (let i = 1; i <= 24; i++) { const u = i / 25 * T2, px = x + dx / T2 * u, pz = z + dz / T2 * u, py = y + v2 * u - 9 * u * u; if (Math.abs(px - bx) < hw && Math.abs(pz - bz) < hd && py < tg.y + (Math.hypot(px - tg.x, pz - tg.z) < 0.7 ? 0.1 : 1.3)) return false; } return true; };
      for (let it = 0; it < 14 && !ok2(TT); it++) TT = Math.min(3.2, TT * 1.08);
    }
    return { T: TT, vx: dx / TT, vz: dz / TT, vy: (tg.y + 0.07 - y + 0.5 * 18 * TT * TT) / TT };
  }
  // one flying grenade (mine = I threw it; the others are simulated the same way from the 'gr' message, so everybody sees it fly, bounce and blow up)
  spawnNade(x, y, z, vx, vy, vz, mine) {
    const m = this.nadeVisual(), n = { d0: [vx, vz], m, x, y, z, vx, vy, vz, t: WEAPONS.grenade.fuse, py: y, noSnap: 0, grounded: false, ground: null, spin: 9, mine, rad: 0.08, hgt: 0.16 };
    m.position.set(x, y, z); this.scene.add(m); (this.nades || (this.nades = [])).push(n); return n;
  }
  onGrenade(m) {   // another player winds up (k 0) or lets go (k 1)
    const r = this.remotes.get(m.id), jt = !this.multi && !!this.jangTeam;   // v603: in TEAM UP Jang the other players are not in 'remotes' (the combat scene draws them): the flight is simulated all the same
    if (!r && !jt) return;
    if (m.k === 0) { if (r) { r.nadeA = performance.now(); r.nadeT = 0.001; r.nadeToss = Math.max(0, Math.min(4, m.toss | 0)); r.nadeHd = !!m.hd; } return; }
    if (m.k === 2) { if (r) { r.nadeA = 0; r.nadeT = 0; r.nadeHd = false; } return; }   // v615: he cancelled (or it blew up in his hand)
    if (!['x', 'y', 'z', 'vx', 'vy', 'vz'].every((k) => Number.isFinite(+m[k]))) return;
    if (r && r.nadeA && r.nadeHd) { r.nadeHd = false; r.nadeA = performance.now() - (NADE_HOLDF[r.nadeToss | 0] ?? 0.55) * (NADE_DUR[r.nadeToss | 0] || 1.12) * 1000; }   // v615: he let go: the arm carries on from the cocked pose
    else if (r && !r.nadeA) { r.nadeA = performance.now() - 700; r.nadeToss = 0; }
    { const n = this.spawnNade(+m.x, +m.y, +m.z, +m.vx, +m.vy, +m.vz, false); n.from = m.id; n.gl = !!m.gl; if (n.gl) { n.t = 1.5; n.spin = 14; } n.aim = !!m.aim; n.smoke = !!m.sm; n.molo = !!m.mo; n.shd = !!m.sh; if (n.smoke || n.molo || n.shd) { n.t = 1.3; this.nadeLook(n); } else if (!n.gl && Number.isFinite(+m.ft) && +m.ft > 0.1 && +m.ft <= WEAPONS.grenade.fuse) n.t = +m.ft; } A.sfx.swing && A.sfx.swing(false);   // v615: the fuse left after he cooked it
  }
  nadeVisual() {
    if (!this.nadeMats) this.nadeMats = { body: new THREE.MeshStandardMaterial({ color: '#4d6128', roughness: 0.6, metalness: 0.25 }), lever: new THREE.MeshStandardMaterial({ color: '#2b2f2a', roughness: 0.5, metalness: 0.6 }) };
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.nadeMats.body); body.scale.y = 1.2; g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8), this.nadeMats.lever); cap.position.y = 0.085; g.add(cap);
    const lev = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.075, 0.03), this.nadeMats.lever); lev.position.set(0.035, 0.07, 0); lev.rotation.z = -0.5; g.add(lev);
    { const old = [...g.children], nm = throwModel('grenade', null, () => { for (const c of old) g.remove(c); }); g.add(nm); }   // v392: the real M67 model in flight (the code-built ball only until it is loaded)
    return g;
  }
  nadeLook(n) {   // smoke bomb = the M67 in grey, molotov = the bottle (v392)
    if (!n || !(n.smoke || n.molo || n.shd)) return; for (const c of [...n.m.children]) n.m.remove(c); n.m.add(throwModel(n.molo ? 'molotov' : 'smoke', n.smoke ? '#9aa6ae' : n.shd ? '#6a7078' : null));
  }
  // the TARGET SIGN: where the crosshair meets the ground (at most 38 m away); the grenade is thrown so that it lands exactly there
  /* v599 ROOFTOP THROW: the first point under the crosshair on a roof is its FRONT LIP, so the sign sat on the wall face and the arc skimmed the edge (the grenade hit the wall and fell back). When the target is a roof / platform clearly higher than my feet and the ground just before it is lower (= a lip), the target moves 1-2 m ONTO the roof, along the look direction, as far as there is still roof. Throw and red arc both use this. */
  /* v856 UPPER-FLOOR / ROOF THROW ASSIST (Jang). Measured in a headless test (the grenade really thrown from 7-23 m at 13 buildings, every camera angle): the 2nd floor could be hit from 16-44 % of the places by 3-11 camera steps, the 3rd floor never, a roof from 12-62 %, and in half of the cases the marker stood on the roof / floor but the grenade landed on the parapet or hit the wall. Reasons: (1) aiming UP never stopped at a floor (v732), so a window of the 2nd floor gave a marker 37 m away; (2) the arc was only 'high enough over the roof edge', never checked against the walls. Now: when the crosshair goes through a window of an UPPER storey the marker lies on that room's floor 1.5-3.4 m behind the window and the arc is bent so that it passes THROUGH the window opening; the flight is test-thrown on the real grenade physics (nadeSim) before the marker is shown, and several heights / depths are tried, so a window gives a wide aiming range. Roof: the same test throw, with higher arcs and deeper targets if the first arc lands on the parapet. A target that cannot be reached falls back to the old behaviour. */
  nadeStart() { const b = this.me.body, yaw = Number.isFinite(this.camYaw) ? this.camYaw + Math.PI : b.yaw; return { x: b.x + Math.sin(yaw) * 0.55, y: b.y + (this.prone ? 0.55 : this.crouch ? 1.05 : 1.55), z: b.z + Math.cos(yaw) * 0.55 }; }
  /* the same physics as the flying grenade in updateNades (a thrown grenade stops at its FIRST touch of the ground): returns where it lands, or null */
  nadeSim(x, y, z, vx, vy, vz) {
    const cs = this.mission && this.mission.cs, off = [];
    try { return this.nadeSim0(x, y, z, vx, vy, vz, cs, off); } finally { for (const q of off) if (q.solid && q.solid._ws) q.solid._ws.active = true; }
  }
  nadeSim0(x, y, z, vx, vy, vz, cs, off) {
    const W = this.world, n = this._ns || (this._ns = { rad: 0.08, hgt: 0.16, noSnap: 0 }); n.x = x; n.y = y; n.z = z; n.vx = vx; n.vy = vy; n.vz = vz; n.py = y; n.hit = 0; const h = 0.025;
    for (let i = 0; i < 160; i++) {
      n.py = n.y; n.vy = Math.max(-30, n.vy - 18 * h); const ox = n.x, oz = n.z; n.x += n.vx * h; n.y += n.vy * h; n.z += n.vz * h;
      if (cs && cs.glassPeek && !this.__noGlassPass) for (const q of cs.glassPeek(ox, n.py, oz, n.x, n.y, n.z)) if (q.solid && q.solid._ws && q.solid._ws.active) { q.solid._ws.active = false; off.push(q); }   /* the test throw flies through a pane the real grenade breaks */
      if (W.resolveHorizontal) { W.resolveHorizontal(n); const mx = n.x - ox, mz = n.z - oz, d0 = Math.hypot(n.vx * h, n.vz * h); if (Math.hypot(mx - n.vx * h, mz - n.vz * h) > 0.004 && d0 > 1e-6) { const nx = n.x - (ox + n.vx * h), nz = n.z - (oz + n.vz * h), nl = Math.hypot(nx, nz) || 1, dn = (n.vx * nx + n.vz * nz) / nl; n.vx = (n.vx - 2 * dn * nx / nl) * 0.45; n.vz = (n.vz - 2 * dn * nz / nl) * 0.45; n.hit = (n.hit || 0) + 1; } }
      const g = W.findGround(n, n.py, false); if (g && n.y <= g.top + 0.06 && n.vy <= 0) return { x: n.x, y: g.top, z: n.z, t: i * h, walls: n.hit | 0 };
      if (W.terrain && n.y < W.terrain(n.x, n.z) - 0.2 && n.vy < 0) return { x: n.x, y: W.terrain(n.x, n.z), z: n.z, t: i * h, walls: n.hit | 0 };
    }
    return null;
  }
  /* the arc that passes through the point at horizontal distance d1 and height wy and lands at distance d2 / height ty (ONE parabola, the gravity is 18) */
  nadeThrough(x, y, z, hx, hz, d1, wy, d2, ty) {
    const dW = wy - y, dT = ty + 0.07 - y; if (!(d2 > d1 + 0.3) || d1 < 0.5) return null;
    const s2 = (dW * d2 - dT * d1) / (9 * d1 * d2 * (d2 - d1)); if (!(s2 > 1e-6)) return null; const s = Math.sqrt(s2), vh = 1 / s, q = (dW + 9 * d1 * d1 * s2) / d1, T = d2 * s;
    if (T < 0.45 || T > 3.4 || vh > 46) return null;
    return { T, vx: hx * vh, vz: hz * vh, vy: q * vh };
  }
  rectEntry(x0, z0, x1, z1, cx, cz, hw, hd) {   /* where (0..1) the segment first enters the rectangle (null: it does not) */
    let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[x0, x1 - x0, cx - hw, cx + hw], [z0, z1 - z0, cz - hd, cz + hd]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) { const w = u; u = v; v = w; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null; }
    return t0;
  }
  nadeWin() {   /* the crosshair goes through a window of an upper storey: the target is that room's floor */
    const cs = this.mission && this.mission.cs; if (!(this.jang && cs && cs.on) || !this.world.terrain || this.__noAssist) return null;
    const now = performance.now(), cam = this.camera, o = cam.position, dv = cam.getWorldDirection(this._nw1 || (this._nw1 = new THREE.Vector3())), b = this.me.body, c = this._nwC;
    if (c && now - c.t < (c.res ? 110 : 240) && Math.abs(c.ox - o.x) < 0.04 && Math.abs(c.oy - o.y) < 0.04 && Math.abs(c.oz - o.z) < 0.04 && Math.abs(c.dx - dv.x) < 0.0015 && Math.abs(c.dy - dv.y) < 0.0015 && Math.abs(c.dz - dv.z) < 0.0015 && Math.abs(c.bx - b.x) < 0.05 && Math.abs(c.by - b.y) < 0.05 && Math.abs(c.bz - b.z) < 0.05 && c.st === !!(this.prone || this.crouch)) return c.res;
    let res = null; const hz = Math.hypot(dv.x, dv.z);
    try { if (hz > 0.12) res = this.nadeWin0(o, dv, hz, b); } catch (e) { res = null; }
    this._nwC = { t: now, ox: o.x, oy: o.y, oz: o.z, dx: dv.x, dy: dv.y, dz: dv.z, bx: b.x, by: b.y, bz: b.z, st: !!(this.prone || this.crouch), res }; return res;
  }
  nadeWin0(o, dv, hz, b) {
    const L = cmbLayout(), bl = L.buildings; if (!bl) return null; const TF = this.world.terrain, ux = dv.x / hz, uz = dv.z / hz, near = [];
    for (const B of bl) { if ((B.fl || 1) < 2) continue; const bx = CMB.x + B.x, bz = CMB.z + B.z; if (Math.hypot(bx - b.x, bz - b.z) > 70) continue; near.push(B); } if (!near.length) return null;
    let W = null, WB = null, WK = 0;
    for (let t = 2; t <= 70 && !W; t += 0.25) {
      const x = o.x + dv.x * t, y = o.y + dv.y * t, z = o.z + dv.z * t; if (Math.hypot(x - b.x, z - b.z) > 48 || y < TF(x, z) + 0.05) break;
      for (const B of near) {
        const bx = CMB.x + B.x, bz = CMB.z + B.z; if (Math.abs(x - bx) > B.w / 2 || Math.abs(z - bz) > B.d / 2) continue;
        if (Math.abs(b.x - bx) < B.w / 2 + 0.3 && Math.abs(b.z - bz) < B.d / 2 + 0.3 && b.y > B.fy - 0.5) return null;   /* I stand inside that building: the old floor logic works there */
        let k = 0; for (let f = 1; f < (B.fl || 1); f++) { const F = B.fy + f * (B.fh + 0.3); if (y >= F + 0.2 && y <= F + B.fh - 0.25) { k = f; break; } }
        if (!k) { if (y < B.fy + B.fh) return null; continue; }   /* the wall under / over the window: no assist */
        W = { x, y, z }; WB = B; WK = k; break;
      }
    }
    if (!W) return null;
    const B = WB, bx = CMB.x + B.x, bz = CMB.z + B.z, F = B.fy + WK * (B.fh + 0.3), st = this.nadeStart();
    /* the real OPENING the crosshair is in (a wall piece under / over / beside a window gives no assist): its sill and lintel decide the heights the arc may pass at */
    const ex = W.x - bx, ez = W.z - bz, sd = [[Math.abs(ez + B.d / 2), 'N'], [Math.abs(ez - B.d / 2), 'S'], [Math.abs(ex + B.w / 2), 'W'], [Math.abs(ex - B.w / 2), 'E']].sort((p, q) => p[0] - q[0])[0][1], al = sd === 'N' || sd === 'S' ? ex : ez, ry = W.y - B.fy;
    const op = (B.openings || []).find((q) => q.k === 'win' && q.s === sd && Math.abs(q.c - al) <= q.hw + 0.05 && ry >= q.y0 - 0.15 && ry <= q.y1 + 0.15); if (!op) return null;
    const wys = []; { const lo = B.fy + op.y0 + 0.28, hi = B.fy + op.y1 - 0.3, md = (lo + hi) / 2; if (hi > lo) for (const v of [Math.max(lo, Math.min(hi, W.y)), md, lo, hi]) if (!wys.some((q) => Math.abs(q - v) < 0.12)) wys.push(v); }
    for (const dep of [2.4, 1.6, 3.4, 4.4]) {
      const Tx = W.x + ux * dep, Tz = W.z + uz * dep; if (Math.abs(Tx - bx) > B.w / 2 - 0.7 || Math.abs(Tz - bz) > B.d / 2 - 0.7) continue;
      const g = this.world.findGround({ x: Tx, y: F - 0.05, z: Tz }, F + 0.05, false); if (!g || Math.abs(g.top - F) > 0.2) continue;
      const dd = Math.hypot(Tx - st.x, Tz - st.z), hx = (Tx - st.x) / dd, hzz = (Tz - st.z) / dd, se = this.rectEntry(st.x, st.z, Tx, Tz, bx, bz, B.w / 2, B.d / 2); if (se === null) continue; const d1 = se * dd;
      for (const wy of wys) {
        const fl = this.nadeThrough(st.x, st.y, st.z, hx, hzz, d1, wy, dd, g.top); if (!fl) continue;
        const r = this.nadeSim(st.x, st.y, st.z, fl.vx, fl.vy, fl.vz);
        if (r && Math.hypot(r.x - Tx, r.z - Tz) < 1.4 && Math.abs(r.y - g.top) < 0.3) return { x: Tx, y: g.top, z: Tz, win: { B, wy }, floor: WK };
      }
    }
    return null;
  }
  nadeRoofFix(t) {   /* a roof target: test-throw it; if the arc lands on the parapet / hits the wall, try higher arcs and deeper points */
    if (this.__noAssist) return t;
    const now = performance.now(), c = this._nrC, b = this.me.body; if (c && now - c.t < 110 && Math.abs(c.bx - b.x) < 0.05 && Math.abs(c.bz - b.z) < 0.05 && Math.abs(c.by - b.y) < 0.05 && Math.abs(c.tx - t.x) < 0.03 && Math.abs(c.tz - t.z) < 0.03 && c.yaw === this.camYaw) return c.res;
    let res = t; try {
      const B = t.roof, bx = CMB.x + B.x, bz = CMB.z + B.z, st = this.nadeStart(), ddx = t.x - st.x, ddz = t.z - st.z, dl = Math.hypot(ddx, ddz) || 1, ux = ddx / dl, uz = ddz / dl; let done = false;
      for (const dep of [0, 1.4, 2.8, 4.2]) {
        const Tx = t.x + ux * dep, Tz = t.z + uz * dep; if (Math.abs(Tx - bx) > B.w / 2 - 0.8 || Math.abs(Tz - bz) > B.d / 2 - 0.8) continue;
        const g = dep ? this.world.findGround({ x: Tx, y: t.y - 0.05, z: Tz }, t.y + 0.05, false) : { top: t.y }; if (!g || Math.abs(g.top - t.y) > 0.3) continue;
        for (const T0 of [0, 1.1, 1.35, 1.7, 2.1, 2.6]) {
          const tg = { x: Tx, y: g.top, z: Tz, roof: B, TT0: T0 }, f = this.nadeFlight(st.x, st.y, st.z, tg), r = this.nadeSim(st.x, st.y, st.z, f.vx, f.vy, f.vz);
          if (r && Math.hypot(r.x - Tx, r.z - Tz) < 1.5 && Math.abs(r.y - g.top) < 0.4) { res = tg; done = true; break; }
        }
        if (done) break;
      }
    } catch (e) { res = t; }
    this._nrC = { t: now, bx: b.x, by: b.y, bz: b.z, tx: t.x, tz: t.z, yaw: this.camYaw, res }; return res;
  }
  nadeTarget() {
    { const w = this.nadeWin(); if (w) return w; }   /* v856 */
    const t = this.nadeTarget0(); if (t.roof) return this.nadeRoofFix(t);   /* v787: already a point ON a roof (v856: test-thrown and corrected) */
    try {
      const b = this.me.body, dv = this.camera.getWorldDirection(this._nd2 || (this._nd2 = new THREE.Vector3())), hz = Math.hypot(dv.x, dv.z);
      if (hz > 0.2 && t.y > b.y + 1.2 && Math.hypot(t.x - b.x, t.z - b.z) > 3) {
        const ux = dv.x / hz, uz = dv.z / hz, gb = this.world.findGround({ x: t.x - ux * 1.2, y: t.y + 0.6, z: t.z - uz * 1.2 }, t.y + 0.6, false);
        if (!gb || gb.top < t.y - 0.8) for (const k of [2.2, 1.6, 1.1]) { const x2 = t.x + ux * k, z2 = t.z + uz * k, g2 = this.world.findGround({ x: x2, y: t.y + 0.6, z: z2 }, t.y + 0.6, false); if (g2 && Math.abs(g2.top - t.y) < 0.35) return { x: x2, y: g2.top, z: z2 }; }
      }
    } catch (e) { /* noop */ }
    return t;
  }
  nadeTarget0() {
    const cam = this.camera, o = cam.position, dv = cam.getWorldDirection(this._nd || (this._nd = new THREE.Vector3())), b = this.me.body;
    let last = null; const TFn = this.world.terrain, JG = !!(this.mission && this.mission.cs), upRay = dv.y > 0.02;
    /* v579: the ray starts at the PLAYER, not at the camera: PRONE (or crouched in a hollow) the camera sits a few centimetres over the ground, 6-8 m BEHIND you, so the ray hit the ground right there and the target sign (and the whole arc) pointed back at you. Hits behind the body are skipped; if the crosshair ground point is closer than 3 m in front of a prone player it is pushed out to 3 m along the look direction. */
    const hzv = Math.hypot(dv.x, dv.z) || 1, tBody = ((b.x - o.x) * dv.x + (b.z - o.z) * dv.z) / (hzv * hzv), tStart = Math.max(2, tBody + 0.3);
    for (let t = tStart; t <= 70; t += 0.6) {
      const x = o.x + dv.x * t, y = o.y + dv.y * t, z = o.z + dv.z * t, g = this.world.findGround({ x, y: y + 0.6, z }, y + 0.6, false), gy = g ? g.top : 0;   /* v517: was y + 2: indoors that found the ROOF above the room, the grenade was aimed at the ceiling */
      if (Math.hypot(x - b.x, z - b.z) > 38) break;
      if (JG && upRay && TFn && gy - TFn(x, z) > 0.3) continue;   /* v732 (Jang only): aiming UP the ray never stops at a floor slab / roof of a building (that made the marker jump back and forth storey by storey while you dragged up); only real hills stop it */
      last = { x, y: gy, z };
      if (y <= gy + 0.05) {
        if (this.prone && Math.hypot(x - b.x, z - b.z) < 3) { const fx = b.x + dv.x / hzv * 3, fz = b.z + dv.z / hzv * 3, g2 = this.world.findGround({ x: fx, y: b.y + 1.2, z: fz }, b.y + 1.2, false); return { x: fx, y: g2 ? g2.top : b.y, z: fz }; }
        return last; }
    }
    if (dv.y > 0.04) {
      if (JG) { const rt = this.nadeRoofTarget(o, dv, b, hzv); if (rt) return rt; }   /* v787: aiming up at a 2-3 storey building: the target is its ROOF */
      if (JG) {   /* v732 (Jang) ONE steady range: aiming above the horizon keeps the marker at the FULL throw range (37.5 m, the same as the farthest ground hit): drag the view up and the marker moves away and stays at the end; drag it down and it comes back step by step. The DISTANCE never changes above the horizon; only the HEIGHT follows the ray (a building standing there gives its storey / roof under the crosshair). */
        const hl = Math.hypot(dv.x, dv.z) || 1, D = 37.5, x = b.x + dv.x / hl * D, z = b.z + dv.z / hl * D, ys = Math.max(b.y + 1.5, Math.min(b.y + 24, o.y + dv.y * (D / hl))), g = this.world.findGround({ x, y: ys + 0.6, z }, ys + 0.6, false);
        const gt = g ? g.top : (this.world.terrain ? this.world.terrain(x, z) : 0); if (gt < b.y + 30) return { x, y: gt, z };
      } else {
        const e = Math.asin(Math.min(1, dv.y)), hl = Math.hypot(dv.x, dv.z) || 1, D = Math.max(4, e <= 0.78 ? 34 : 34 * Math.sin(2 * Math.min(e, 1.4))), x = b.x + dv.x / hl * D, z = b.z + dv.z / hl * D, g = this.world.findGround({ x, y: b.y + 24, z }, b.y + 24, false);   // v550 / v523 (GTA, unchanged)
        const gt = g ? g.top : (this.world.terrain ? this.world.terrain(x, z) : 0); if (gt < b.y + 30) return { x, y: gt, z };
      }
    }
    if (last) return last;
    const x = b.x + Math.sin(b.yaw) * 30, z = b.z + Math.cos(b.yaw) * 30, g = this.world.findGround({ x, y: b.y + 3, z }, b.y + 3, false); return { x, y: g ? g.top : b.y, z };
  }
  /* v787 ROOFTOP THROW (Jang): aiming UP at a building the marker used to run out to the full 37.5 m, so the roof of a 2-3 storey building next to you could never be chosen, and the flat arc hit the wall under the edge anyway. Now: the look ray is followed; where it meets a building that is higher than my feet (a roof 1.2 - 14 m up) below the roof line (the wall) or at most 2 m above it (just over the edge), the target is the ROOF 1-2 m in from the edge along the look direction. */
  bldRoof(B) {   /* the roof slab top: the highest active slab inside the footprint (probed), else floor level + building height */
    if (B._rf !== undefined) return B._rf; let top = -1e9; const wx = CMB.x + B.x, wz = CMB.z + B.z;
    try { for (const [ax, az] of [[0, 0], [0.3, 0.25], [-0.3, 0.25], [0.3, -0.25], [-0.3, -0.25]]) { const px = wx + ax * B.w, pz = wz + az * B.d; for (const sl of this.world.sl(px, pz)) { if (!sl.active || px < sl.x0 || px > sl.x1 || pz < sl.z0 || pz > sl.z1) continue; if (sl.y1 > top && sl.y1 < (B.fy || 0) + (B.top || 0) + 1.5) top = sl.y1; } } } catch (e) { /* noop */ }
    if (!(top > -1e8) && Number.isFinite(B.top)) top = (B.fy || 0) + B.top;
    return (B._rf = top > -1e8 ? top : null);
  }
  nadeRoofTarget(o, dv, b, hzv) {
    try {
      const L = cmbLayout(), ux = dv.x / hzv, uz = dv.z / hzv, bl = L.buildings; if (!bl) return null;
      for (let t = 1.5; t <= 60; t += 0.5) {
        const x = o.x + dv.x * t, y = o.y + dv.y * t, z = o.z + dv.z * t; if (Math.hypot(x - b.x, z - b.z) > 34) break;
        for (const B of bl) {
          if (Math.abs(x - CMB.x - B.x) > B.w / 2 + 0.15 || Math.abs(z - CMB.z - B.z) > B.d / 2 + 0.15) continue;
          if (B.roof === 'gable') continue; const rf = this.bldRoof(B); if (rf === null || rf < b.y + 1.2 || rf > b.y + 14) continue;
          if (y > rf + 2) return null;   /* the crosshair is well above this roof: throw on over it (old behaviour) */
          for (const k of [1.8, 1.3, 0.9, 0.5]) { const x2 = x + ux * k, z2 = z + uz * k; if (Math.abs(x2 - CMB.x - B.x) > B.w / 2 - 0.3 || Math.abs(z2 - CMB.z - B.z) > B.d / 2 - 0.3) continue; const g = this.world.findGround({ x: x2, y: rf - 0.05, z: z2 }, rf + 0.05, false); if (g && Math.abs(g.top - rf) < 0.45 && Math.hypot(x2 - b.x, z2 - b.z) > 3) return { x: x2, y: g.top, z: z2, roof: B }; }
          return null;
        }
      }
    } catch (e) { /* noop */ }
    return null;
  }
  nadeMarkTick() {
    const on = this.meta.city && this.weapon === 'grenade' && !this.drive && !!this.wallet && this.heldCount() > 0 && !(this.mission && this.mission.hold);
    if (!this.nadeMark) {
      const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 40), mat), ring2 = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.26, 24), mat);
      for (const a of [0, Math.PI / 2]) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.12), mat); bar.rotation.z = a; g.add(bar); }
      g.add(ring, ring2); g.rotation.x = -Math.PI / 2; g.renderOrder = 999; g.visible = false; this.scene.add(g); this.nadeMark = g; this._nmMat = mat;
    }
    const mk = this.nadeMark; if (!on) { mk.visible = false; this._shSt = null; this.shieldSign(null); this.nadeArc(null); return; }
    const t = this.nadeTarget(), pulse = 1 + Math.sin(performance.now() / 160) * 0.08, R = WEAPONS.grenade.radius;
    /* v782 STEEL SHIELD in the hand: the landing sign is a green crosshair + wall outline ONLY where the wall can really stand (flat, dry, free ground under all 2.8 m of it); anywhere else a red DISABLED sign (and the throw is refused) */
    if ((this.heldThrow === 'shield' || this.nadeKind === 'shield') && this.mission && this.mission.cs) {
      const b0 = this.me.body, ang = Math.round(Math.atan2(-(t.x - b0.x), -(t.z - b0.z)) * 50) / 50, sp = cmbShieldSpot(t.x - CMB.x, t.z - CMB.z, t.y, ang);
      this._shSt = { ok: sp.ok, why: sp.why, ang }; mk.visible = false; this.shieldSign(t, pulse); this.nadeArc(t); return;
    }
    this._shSt = null; this.shieldSign(null);
    { const as = !!(t.win || t.TT0 !== undefined); if (this._asst !== as) { this._asst = as; this._nmMat.color.set(as ? '#4ade80' : '#ff3b30'); } }   /* v856: GREEN = this throw was test-flown and lands exactly there (through the window / on the roof); red = the ordinary throw */
    mk.visible = true; mk.position.set(t.x, t.y + 0.08, t.z); mk.scale.setScalar(pulse * (R / 7));
    { const TF = this.world.terrain; if (this.jang && TF && !(this.mission && this.mission.cs && this.mission.cs.inBuilding)) {   /* v631 (Jang): the landing sign lies ON the slope (it was a flat disc half buried in a hillside) */
        const gx = (TF(t.x + 1, t.z) - TF(t.x - 1, t.z)) / 2, gz = (TF(t.x, t.z + 1) - TF(t.x, t.z - 1)) / 2, nrm = (this._nmN || (this._nmN = new THREE.Vector3())).set(-gx, 1, -gz).normalize(), qa = this._nmQ || (this._nmQ = new THREE.Quaternion()), qf = this._nmF || (this._nmF = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
        if (Math.abs(t.y - TF(t.x, t.z)) < 0.6) { qa.setFromUnitVectors(this._nmU || (this._nmU = new THREE.Vector3(0, 1, 0)), nrm); mk.quaternion.copy(qa).multiply(qf); } else mk.rotation.set(-Math.PI / 2, 0, 0); } }
    this.nadeArc(t);
  }
  /* v782: the steel-shield landing sign: green crosshair + wall outline on a good spot, a red prohibition sign (circle + slash) and a small DISABLED label on a bad one */
  shieldSign(t, pulse = 1) {
    let el = this._shNo; if (!el) { el = this._shNo = document.createElement('div'); el.id = 'shield-no'; el.innerHTML = '<i></i><b>CAN\u2019T PLACE HERE</b><small></small>'; el.style.display = 'none'; document.body.appendChild(el); }
    if (!this._shOk) {
      const mkm = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
      const ok = new THREE.Group(), gm = mkm('#4ade80'); ok.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 28), gm)); for (const a of [0, Math.PI / 2]) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.07), gm); bar.rotation.z = a; ok.add(bar); }
      const fp = new THREE.Group(); fp.name = 'fp'; for (const [w, h, x, y] of [[2.8, 0.06, 0, 0.17], [2.8, 0.06, 0, -0.17], [0.06, 0.4, 1.4, 0], [0.06, 0.4, -1.4, 0]]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm); e.position.set(x, y, 0); fp.add(e); } ok.add(fp);
      ok.rotation.x = -Math.PI / 2; ok.renderOrder = 999; ok.visible = false; this.scene.add(ok); this._shOk = ok;
      const no = new THREE.Group(), rm = mkm('#ff3b30'); no.add(new THREE.Mesh(new THREE.RingGeometry(0.46, 0.62, 36), rm)); const sl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.14), rm); sl.rotation.z = Math.PI / 4; no.add(sl);
      no.rotation.x = -Math.PI / 2; no.renderOrder = 999; no.visible = false; this.scene.add(no); this._shNoM = no;
    }
    const ok = this._shOk, no = this._shNoM, st = this._shSt;
    if (!t || !st) { ok.visible = false; no.visible = false; if (el.style.display !== 'none') el.style.display = 'none'; return; }
    const g = st.ok ? ok : no, o = st.ok ? no : ok; o.visible = false; g.visible = true; g.position.set(t.x, t.y + 0.1, t.z); g.scale.setScalar(pulse);
    if (st.ok) ok.rotation.set(-Math.PI / 2, 0, st.ang);   // the outline lies along the wall: its long side runs along (cos ang, -sin ang)
    const why = { water: 'WATER', uneven: 'GROUND IS NOT FLAT', blocked: 'SOMETHING IS IN THE WAY' }[st.why] || '';
    const show = !st.ok, d = show ? 'flex' : 'none'; if (el.style.display !== d) el.style.display = d; if (show && el._w !== why) { el._w = why; el.lastChild.textContent = why; }
  }
  /* v564 PUBG throw bar: a red ribbon arc from the hand to the landing sign (the SAME flight formula as the real throw), an orange diamond with the fuse seconds over the grenade (held, then flying), and a CANCEL button on touch screens */
  nadeArc(t) {
    const N = 28;
    if (!this.arcMesh) {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 6), idx = []; for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0.88, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = 998; m.visible = false; this.scene.add(m); this.arcMesh = m;
      const cb = document.createElement('button'); cb.id = 'nade-cancel'; cb.textContent = 'Cancel'; cb.style.display = 'none'; document.body.appendChild(cb);
      const cx = (e) => { e.preventDefault(); e.stopPropagation(); if (race && race.weapon === 'grenade') { race.nadeAbort(); race.equip('fist'); } }; cb.addEventListener('pointerdown', cx); this.arcCancel = cb;
    }
    const m = this.arcMesh, cb = this.arcCancel, kind = this.heldThrow || 'grenade';
    if (!t) { if (m.visible) m.visible = false; if (cb.style.display !== 'none') cb.style.display = 'none'; this.fuseTag(0, null); return; }
    const b = this.me.body, yaw = Number.isFinite(this.camYaw) ? this.camYaw + Math.PI : b.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const x0 = b.x + fx * 0.55, y0 = b.y + (this.prone ? 0.55 : this.crouch ? 1.05 : 1.55), z0 = b.z + fz * 0.55, dx = t.x - x0, dz = t.z - z0, d = Math.max(1.5, Math.hypot(dx, dz));
    const { T, vx, vy, vz } = this.nadeFlight(x0, y0, z0, t);
    const hl = Math.hypot(vx, vz) || 1, sx = -vz / hl, sz = vx / hl, cp = this.camera.position, P = m.geometry.attributes.position.array;
    const sst = this._shSt; m.material.color.set(sst ? (sst.ok ? '#7bf08a' : '#8b8f96') : this._asst ? '#4ade80' : '#ff3b2f');   /* v782: shield: green line on a good spot, grey when disabled */
    const jg = !!(this.mission && this.mission.cs); m.material.opacity = jg ? (this.nadeHolding || this.nadeT > 0 ? 0.95 : 0.6) : 0.88;   /* v615: faint while the grenade is only in the hand, bright while the pin is out */
    for (let i = 0; i <= N; i++) {
      const u = i / N * T, x = x0 + vx * u, y = y0 + vy * u - 9 * u * u, z = z0 + vz * u, dc = Math.hypot(x - cp.x, y - cp.y, z - cp.z), w = (jg ? Math.max(0.004, dc * 0.0021) : Math.min(0.2, 0.012 + dc * 0.0085)) * (i === 0 ? 0.4 : 1);   /* v615: a THIN line (about 3 px on any screen at any distance), the old ribbon was 20-40 cm wide */
      P[i * 6] = x - sx * w; P[i * 6 + 1] = y; P[i * 6 + 2] = z - sz * w; P[i * 6 + 3] = x + sx * w; P[i * 6 + 4] = y; P[i * 6 + 5] = z + sz * w;
    }
    m.geometry.attributes.position.needsUpdate = true; m.visible = true;
    if (IS_TOUCH && cb.style.display !== 'block') cb.style.display = 'block';
    this.fuseTag(0, { x: x0 + vx * 0.12, y: y0 + vy * 0.12 - 0.13 + 0.35, z: z0 + vz * 0.12, s: kind === 'grenade' ? Math.ceil(Math.max(0, WEAPONS.grenade.fuse - (this.nadeHeld || 0)) - 1e-6) : 2 });   /* v782: every throwable shows the orange fuse diamond in the hand like PUBG (frag = its fuse, smoke / molotov / steel shield = the 2 s they take after the throw) */   /* v615: the diamond counts the fuse down while it is cooked in the hand */
  }
  fuseTag(i, p) {   /* the orange fuse diamond i (0 = the held grenade, 1.. = the flying ones): p = {x,y,z,s} or null to hide it */
    const a = this.fuseTags || (this.fuseTags = []); let el = a[i];
    if (!p) { if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
    if (!el) { el = a[i] = document.createElement('div'); el.className = 'nade-fuse'; el.innerHTML = '<b></b><i>s</i>'; document.body.appendChild(el); }
    const v = (this._fv || (this._fv = new THREE.Vector3())).set(p.x, p.y, p.z).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    if (el.style.display !== 'block') el.style.display = 'block';
    const txt = String(Math.max(0, p.s)).padStart(2, '0'); if (el._t !== txt) { el._t = txt; el.firstChild.textContent = txt; }
    el.style.transform = 'translate(' + ((v.x * 0.5 + 0.5) * innerWidth - 20).toFixed(0) + 'px,' + ((0.5 - v.y * 0.5) * innerHeight - 20).toFixed(0) + 'px)';
  }
  fuseTagsFlying() {   /* the countdown diamonds over the grenades in the air */
    let k = 1; for (const n of this.nades || []) { if (n.smoke || n.molo || n.shd || k > 4) continue; this.fuseTag(k++, { x: n.x, y: n.y + 0.4, z: n.z, s: Math.ceil(Math.max(0, n.t)) }); } for (; k <= 4; k++) this.fuseTag(k, null);
  }
  updateNades(dt, b) {
    this.nadeMarkTick(); this.smokeTick(dt); this.fireTick(dt);
    if (this.nadeT > 0) {   // the throw animation: 0..1 (the same clip lengths as the baked clips, a little sped up)
      const mode = this.nadeToss | 0, dur = NADE_DUR[mode], rel = NADE_REL[mode], hold = NADE_HOLDF[mode] ?? 0.55, FZ = WEAPONS.grenade.fuse;
      if (!this.nadeRel && (this.downed || this.drive || this.healing() || this.menuOpen)) { this.nadeAbort(); return this.fuseTagsFlying(); }
      if (!this.nadeRel && this.nadeCook && this.fireHeld && this.nadeT >= hold - 1e-6) {   /* v615: the fire button is still down: the hand stays cocked back and the fuse burns */
        this.nadeT = hold; this.nadeHolding = true; this.nadeHeld = 0;   /* v732: held in the hand it NEVER burns down or goes off: the fuse only starts when it is thrown (hold as long as you like) */
        if (Number.isFinite(this.camYaw)) { let dy = this.camYaw + Math.PI - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * Math.min(1, dt * 14); }   /* the body keeps turning with the camera while the grenade is cocked */
      } else { this.nadeHolding = false; this.nadeT += dt / dur; }
      if (!this.nadeRel && this.nadeT >= rel && this.nadeKind === 'shield' && this._shSt && !this._shSt.ok) { this.nadeAbort(); this.toast && this.toast('CAN\u2019T PLACE THE SHIELD HERE - AIM AT FLAT, FREE GROUND', 2); return this.fuseTagsFlying(); }   /* v782: the spot went bad while the shield was in the cocked hand: nothing is thrown, nothing is used up */
      if (!this.nadeRel && this.nadeT >= rel) {
        this.nadeRel = true;
        const nk = this.nadeKind, smk = nk === 'smoke', mol = nk === 'molotov', shd = nk === 'shield', cbk = this.wallet.cb; this.nadeKind = null;
        if (smk || mol || shd ? !!(cbk && cbk.inv && cbk.inv[nk]-- > 0) : this.wallet.useNade()) {
          const yaw = b.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
          const x = b.x + fx * 0.55, y = b.y + (this.prone ? 0.55 : this.crouch ? 1.05 : 1.55), z = b.z + fz * 0.55, tg = this.nadeTarget();
          const { vx, vy, vz } = this.nadeFlight(x, y, z, tg);   // flies in an arc that lands ON the target sign (the SAME formula as the red line)
          const n = this.spawnNade(x, y, z, vx, vy, vz, true); n.aim = true; n.smoke = smk; n.molo = mol; n.shd = shd; if (smk || mol || shd) { n.t = 1.3; this.nadeLook(n); } else if (this.nadeHeld > 0) n.t = Math.max(0.35, FZ - this.nadeHeld); this.updateAmmoHud();   /* v615: the time it was cooked in the hand is gone from the fuse */
          this.nadeCook = false; this.nadeHolding = false;
          if (this.multi || (this.jangTeam && this.jangTeam.net)) app.net.send({ t: 'gr', k: 1, aim: 1, sm: smk ? 1 : 0, mo: mol ? 1 : 0, sh: shd ? 1 : 0, ft: +n.t.toFixed(2), x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), vx: +vx.toFixed(2), vy: +vy.toFixed(2), vz: +vz.toFixed(2) });   // the same throw is simulated on every screen
          A.sfx.swing && A.sfx.swing(false);
        }
      }
      if (this.nadeT >= 1) { this.nadeT = 0; this.nadeRel = false; if (this.weapon === 'grenade' && this.heldCount() <= 0) { this.weapon = null; this.heldThrow = null; this.syncAct(); } this.updateAmmoHud(); }
    }
    this.fuseTagsFlying(); if (!this.nades || !this.nades.length) return;
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i]; n.t -= dt;
      let steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
      for (let k = 0; k < steps; k++) {
        n.py = n.y; n.vy = Math.max(-30, n.vy - (n.gl ? 7 : 18) * h); const ox = n.x, oz = n.z; n.x += n.vx * h; n.y += n.vy * h; n.z += n.vz * h;
        { const cs9 = this.jang && this.mission && this.mission.cs; if (cs9 && cs9.on && cs9.glassShot) cs9.glassShot(ox, n.py, oz, n.x, n.y, n.z); }   /* v856: a grenade breaks a window pane it flies into (like a bullet) and flies on: it used to bounce off the glass of a wide window */
        if (this.world.resolveHorizontal) { this.world.resolveHorizontal(n); const mx = n.x - ox, mz = n.z - oz, d0 = Math.hypot(n.vx * h, n.vz * h); if (Math.hypot(mx - n.vx * h, mz - n.vz * h) > 0.004 && d0 > 1e-6) { const nx = n.x - (ox + n.vx * h), nz = n.z - (oz + n.vz * h), nl = Math.hypot(nx, nz) || 1, dn = (n.vx * nx + n.vz * nz) / nl; n.vx = (n.vx - 2 * dn * nx / nl) * 0.45; n.vz = (n.vz - 2 * dn * nz / nl) * 0.45; if (Math.abs(dn) > 3) A.sfx.click(); } }
        const g = this.world.findGround(n, n.py, false);
        if (g && n.y <= g.top + 0.06 && n.vy <= 0) { n.y = g.top + 0.06; if (n.aim) { n.aim = false; n.vx *= 0.1; n.vz *= 0.1; n.vy = 0; A.sfx.click(); n.spin *= 0.3; continue; } if (n.vy < -2.5) { A.sfx.click(); n.vx *= 0.65; n.vz *= 0.65; } else { n.vx *= Math.max(0, 1 - 4 * h); n.vz *= Math.max(0, 1 - 4 * h); } n.vy = n.vy < -2.5 ? -n.vy * 0.38 : 0; n.spin *= 0.6; }
      }
      n.m.position.set(n.x, n.y, n.z); n.m.rotation.x += n.spin * dt; n.m.rotation.z += n.spin * 0.6 * dt;
      if (n.t <= 0 && n.shd && n.t > -4) { const sx = n.x - CMB.x, sz = n.z - CMB.z, sg = Math.max(cmbHt(sx, sz), cmbSupportY(cmbLayout(), sx, sz, 0.3, n.y)); if (n.y > sg + 0.35) continue; }   /* v760: the steel shield waits until it really lies on the ground / a roof / a floor */
      if (n.t <= 0) { this.scene.remove(n.m); this.nades.splice(i, 1); if (n.smoke) this.smokeBoom(n.x, n.y, n.z, n.mine); else if (n.shd) this.shieldBoom(n.x, n.y, n.z, n.mine, n.d0); else if (n.molo) this.fireBoom(n.x, n.y, n.z, n.mine, n.bot, n.from); else this.grenadeBoom(n.x, n.y, n.z, n.mine, n.from, n.bot); }
    }
  }
  /* v313 MOLOTOV: the bottle breaks, the ground burns in a 3.4 m circle for 8 s: flames + smoke, bots in it lose health (the server does it in a shared match), and so do YOU (and teammates) while standing in it */
  fireBoom(x, y, z, mine = true, bot = false, from) {
    const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.sim && !bot && (mine || !cs.shared)) cs.sim.addFire(x - CMB.x, z - CMB.z, 3.4, 8, mine ? (cs.shared && this.jangTeam ? this.jangTeam.myId : undefined) : undefined);
    if (cs && cs.on && cs.gas) cs.gas.near(x, z, 4.2, bot ? undefined : (mine ? undefined : from), mine); if (cs && cs.on && cs.oil) cs.oil.near(x, z, 3.4, bot ? undefined : (mine ? undefined : from), mine);   /* v680: a molotov's flames set a gas cylinder off */
    (this.fireFx || (this.fireFx = [])).push({ x, y, z, t: 8, tk: 0.5, from: bot ? -1 : from }); { const fx = this.fxs(); fx.clip = cs && cs.on && cs.wallClip ? (px, pz, dx, dz, l) => cs.wallClip(px, pz, dx, dz, l) : null; fx.blast(x, y, z, 3.4, true); fx.fire(x, y, z, 8); } A.sfx.click && A.sfx.click(); this.particles.emit(x, y + 0.3, z, 14, { color: '#ffb347', speed: 3.2, up: 2.4, life: 0.5, size: 0.4, gravity: 2 });
  }
  /* v681: one small flame of a burning oil line (a point of the line): hurts like the molotov fire but only 1.6 m wide and 6 s long; no blast. `big` = it also gets the flame picture (every second point, to spare the phones) */
  oilFire(x, y, z, mine = true, from, big = true) {
    const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.sim && (mine || !cs.shared)) cs.sim.addFire(x - CMB.x, z - CMB.z, 1.6, 6, mine ? (cs.shared && this.jangTeam ? this.jangTeam.myId : undefined) : undefined);
    (this.fireFx || (this.fireFx = [])).push({ x, y, z, t: 6, tk: 0.5, from, r: 1.6 });
    if (big) { const fx = this.fxs(); fx.clip = cs && cs.on && cs.wallClip ? (px, pz, dx, dz, l) => cs.wallClip(px, pz, dx, dz, l) : null; fx.fire(x, y, z, 6, 1.5); }
  }
  fireTick(dt) {
    const a = this.fireFx, cs = this.mission && this.mission.cs, b = this.me.body, alive = !!(cs && cs.on && !cs.dropping && cs.hp > 0 && cs.deadT <= 0); let inF = null;
    if (a && a.length) for (let i = a.length - 1; i >= 0; i--) { const f = a[i]; f.t -= dt;
      if (f.t <= 0) { a.splice(i, 1); continue; }
      if (Math.random() < dt * 5) this.particles.emit(f.x + (Math.random() - 0.5) * 5, f.y + 0.4, f.z + (Math.random() - 0.5) * 5, 1, { color: '#ffb347', speed: 0.8, up: 3.2, life: 1.1, size: 0.12, gravity: -1 });   // v416: a few sparks (the flames themselves are in fire.js)
      if (alive && Math.hypot(b.x - f.x, b.z - f.z) < (f.r || 3.6) && Math.abs(b.y - f.y) < 2.2) inF = f; }
    /* v604 PUBG molotov: in the flames 12.5 damage per second + the burning status (10 per second for 4 s, renewed while you stand in it) that follows you out of the fire; you cannot aim down the sights while burning */
    if (!alive) { this.burnT = 0; return; }
    if (inF) { this.burnT = 4; this.burnFrom = inF.from; }
    if (!(this.burnT > 0)) return;
    this.burnT -= dt; this.burnTk = (this.burnTk === undefined ? 0.5 : this.burnTk) - dt;
    if (this.aiming) { this.aiming = false; this.aimT = 0; this.syncAct && this.syncAct(); }
    if (this.burnTk <= 0) { this.burnTk += 0.5; cs.burnHurt(4 + (inF ? 5 : 0), this.burnFrom); if (this.toast && !(this._burnT > performance.now())) { this._burnT = performance.now() + 1500; this.toast('YOU ARE BURNING - get out of the fire'); } }
  }
  // a smoke bomb: a grey cloud that grows in 1.5 s, stays 15 s and thins out; the bots cannot see through it
  smokeBoom(x, y, z, mine = true) {   // v403: SOFT billowing smoke (camera-facing puffs with a cloudy texture) instead of seven hard grey balls
    const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.sim && (mine || !cs.shared)) { cs.sim.addSmoke(x - CMB.x, z - CMB.z, 6.5, 15); }   /* v603: only the thrower tells the server (every screen used to send one) */
    this.fxs().smoke(x, y, z, 15); A.sfx.click && A.sfx.click();
  }
  /* v759 STEEL SHIELD: where it lands a steel wall rises (long side across the throw); every screen puts the same solid in its own grid, only the thrower tells the server */
  shieldBoom(x, y, z, mine = true, d0) {
    const dx = d0 ? d0[0] : 0, dz = d0 ? d0[1] : 1, ax = Math.round(Math.atan2(-dx, -dz) * 50) / 50, lx = x - CMB.x, lz = z - CMB.z, gy = Math.max(cmbHt(lx, lz), cmbSupportY(cmbLayout(), lx, lz, 0.3, y));   /* v760: always on the surface BELOW it (ground, rooftop, floor), never hanging in the air */
    cmbShieldHooks.add = (sds) => { const w = this.world; if (w && w.addStatic) for (const s of sds) s._ws = w.addStatic(CMB.x + s.x0, s.y0, CMB.z + s.z0, CMB.x + s.x1, s.y1, CMB.z + s.z1, { name: 'building' }); };   /* v759: the player's body + grenades collide with it */
    cmbShieldHooks.rem = (sds) => { const w = this.world; for (const s of sds) if (s._ws && w && w.removeStatic) w.removeStatic(s._ws); };
    cmbPlaceShield(lx, lz, ax, gy); const cs = this.mission && this.mission.cs; if (mine && cs && cs.on && cs.sim && cs.sim.addShield && cs.shared) cs.sim.addShield(lx, lz, ax, gy);
    (this._stl || (this._stl = new SteelShields(this.scene))).spawn(x, gy, z, ax, 40); A.sfx.click && A.sfx.click();
  }
  fxs() { return this._fxs || (this._fxs = new FireSmokeFX(this.scene, IS_TOUCH)); }
  smokeTick(dt) { if (this._fxs) this._fxs.update(dt, this.camera); if (this._stl) this._stl.update(dt); cmbTickShields(); }   // v416: smoke + fire visuals live in fire.js
  grenadeBoom(x, y, z, mine = true, from, bot = false) {
    const W = WEAPONS.grenade, R = W.radius, cp = this.camera.position, dd = Math.hypot(cp.x - x, cp.z - z), b = this.me.body;
    { const fx = this.fxs(); fx.blast(x, y, z, R); }   /* v564: fireball + smoke column + dust ring + shockwave + sparks + scorch (fire.js) */
    this.particles.emit(x, y + 0.2, z, 14, { color: '#8a7a66', speed: 10, up: 3.5, life: 0.9, size: 0.2, gravity: 14, spread: 1.4 });   // flying dirt and chips
    this.boomFlash(dd);
    A.sfx.boom(0.75 * Math.max(0.2, 1 - dd / 90)); if (dd < 45) this.shake = Math.max(this.shake || 0, 0.55 * (1 - dd / 45));
    { const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.glassBlast) cs.glassBlast(x, y, z, R); }   /* v351: JANG: the blast shatters nearby windows */
    { const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.gas) cs.gas.near(x, z, 5.5, mine ? undefined : from, mine); if (cs && cs.on && cs.oil) cs.oil.near(x, z, 4.5, mine ? undefined : from, mine); }   /* v680: a gas cylinder close to ANY blast goes off too (every screen sees the same blast, so every screen does it itself) */
    if (mine) this.nadeDamage(x, z, R, W);
    if (!bot) { const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.blastMe) cs.blastMe(x, y, z, mine ? undefined : from); }   /* v604 PUBG: the blast hurts me whoever threw it: the other team, my teammates and my own grenade (a bot's grenade comes as an 'nbang' event) */
    if (mine && this.copGhosts && this.multi) for (const h of this.copGhosts.near(x, z, R)) this.hitGhostCop(h, h.k === 'c' ? 8 * (1 - h.d / (R + 2)) : W.dmg * (1 - 0.55 * h.d / R), false, true);
    if (!this.drive) { const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || 1; if (d < R * 0.85 && (b.immune || 0) <= 0) { if (knock(b, dx / d, dz / d, 5 + 8 * (1 - d / R))) { b.vy = 3.5; b.stun = 0.8; this.crouch = false; A.voice.pain(0.9); } } }   // the blast knocks ME down whoever threw it
  }
  boomFlash(dd) {   /* v564: a white-orange flash over the screen when a blast goes off close to you (a plain CSS fade: no lights, nothing to recompile) */
    if (!(dd < 16)) return; let el = this._bfl; if (!el) { el = this._bfl = document.createElement('div'); el.id = 'boomflash'; document.body.appendChild(el); }
    el.style.setProperty('--bf', (0.78 * (1 - dd / 16)).toFixed(2)); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  }
  // a blast wrecks the vehicles around it: the close ones are destroyed at once, the farther ones are badly damaged; every damaged one smokes and blows up a few seconds later
  nadeCars(x, z, R, crime) {
    for (const st of this.fireCars()) {
      if (st.wreck) continue; const d = Math.hypot(st.x - x, st.z - z); if (d > R + 2) continue;
      if (st.hp === undefined) st.hp = 100;
      st.hp = d < R * 0.7 ? 0 : Math.max(0, st.hp - 130 * (1 - d / (R + 2)));
      if (st.hp < 62) { st.hp = 0; st.burnT = Math.max(st.burnT || 0, 3.2); }   // smoking -> burning -> explodes (cars blow up when burnT passes 6 s; this starts the fuse at 3.2 s)
      if (crime) this.crime('car', st.x, st.z);
    }
  }
  nadeDamage(x, z, R, W) {   // what MY grenade does to the shared world (peds, police, cars); the host does the same for a guest's grenade ('gb' event)
    if (this.multi && !this.simHost) this.evt({ k: 'gb', x: +x.toFixed(1), z: +z.toFixed(1) });
    if (this.peds) this.peds.blast(x, z, R, W.dmg, (p, dead) => { this.earn(dead ? PAY.kill : PAY.hit); this.crime(dead ? 'kill' : 'hit', p.x, p.z); this.particles.emit(p.x, 1.2, p.z, 8, { color: '#ff5a4a', speed: 3, up: 2, life: 0.35, size: 0.2 }); });
    if (this.wanted) this.wanted.blast(x, z, R, W.dmg);
    if (this.mission && (this.mission.mission === 'zombie' || this.mission.mission === 'poli') && this.mission.zs && this.mission.zs.active) this.mission.zs.blast(x, z, R);
    if (this.mission && this.mission.cs && this.mission.cs.active) this.mission.cs.blast(x, z, R);
    this.nadeCars(x, z, R, true);
    this.crime('shot', x, z);
  }
  // ---- THIEF CHASE on the summit: the thief's volleys and the police pistol
  policeGun() {
    if (!this.wallet) return; const had = this.wallet.owns('pistol') || this.wallet.owns('ak') || this.wallet.owns('sniper'), g = this.wallet.gift('pistol');
    if (!had) { this.weapon = 'pistol'; this.syncAct(); this.updateAmmoHud(); this.toast('POLICE PISTOL ISSUED'); } else if (g) { this.updateAmmoHud(); this.toast('AMMO TOPPED UP'); }
  }
  // a mission hands you a weapon (the sniper rifle for SNIPE THE TRUCK): you keep it if you already own it, and it is equipped
  giveWeapon(k, msg) {
    if (!this.wallet) return; const had = this.wallet.owns(k), g = this.wallet.gift(k);
    this.weapon = k; this.syncAct(); this.updateAmmoHud(); if (!had) this.toast(msg || 'WEAPON ISSUED'); else if (g) this.toast('AMMO TOPPED UP');
  }
  thiefShot(m) {
    const mi = this.mission, ts = mi && (mi.mission === 'snipe' ? mi.ss : mi.ts); if (!ts || !m || !Number.isFinite(+m.x) || !Number.isFinite(+m.z) || !this.tracers) return;
    const sx = +m.x, sz = +m.z, sy = (ts.ground ? ts.ground(sx, sz) : 0) + 1.4, mine = m.i === this.localId;
    let tx, ty, tz; if (mine) { const b = this.me.body; tx = b.x; ty = b.y + 1.1; tz = b.z; if (this.drive) { tx = this.drive.st.x; tz = this.drive.st.z; ty = this.drive.st.y + 0.9; } } else { const r = this.remotes && this.remotes.get(m.i); if (r) { tx = r.x; ty = (r.y || 0) + 1.1; tz = r.z; } else { const b = this.me.body; tx = b.x; ty = b.y + 1.1; tz = b.z; } }
    if (!m.h) { tx += (Math.random() - 0.5) * 3; tz += (Math.random() - 0.5) * 3; ty += (Math.random() - 0.5); }
    const dx = tx - sx, dy = ty - sy, dz = tz - sz, len = Math.hypot(dx, dy, dz) || 1, q = this.tracers.find((t) => t.t <= 0) || this.tracers[0];
    if (q) { q.t = 0.09; q.m.visible = true; q.m.position.set(sx + dx / 2, sy + dy / 2, sz + dz / 2); q.m.lookAt(tx, ty, tz); q.m.scale.set(1, 1, Math.min(len, 90)); }
    const cd = Math.hypot(sx - this.camera.position.x, sz - this.camera.position.z); A.sfx.shot(0, Math.max(0.25, 1 - cd / 140));
    this.particles.emit(sx, sy, sz, 3, { color: '#ffd23f', speed: 2, up: 0.5, life: 0.1, size: 0.25 });
    if (m.h) { if (mine) { this.hurtFx(0.55); this.shake = Math.max(this.shake || 0, 0.3); } this.particles.emit(tx, ty, tz, 6, { color: '#ff5a4a', speed: 2.4, up: 1.2, life: 0.3, size: 0.15 }); }
    else this.particles.emit(tx, Math.max(0.1, ty - 0.8), tz, 5, { color: '#cfc7b4', speed: 2, up: 1.6, life: 0.4, size: 0.2 });
  }
  // GTA V style damage feedback: no health bar, a red haze at the screen edges that fades by itself (k 0..1); a few quick hits stack up
  // a police officer fires at me: tracer, bang, and (if it hits) the red haze
  copShot(sx, sy, sz, tx, ty, tz, hit) {
    if (!hit) { tx += (Math.random() - 0.5) * 4; tz += (Math.random() - 0.5) * 4; ty += (Math.random() - 0.5); }
    const dx = tx - sx, dy = ty - sy, dz = tz - sz, len = Math.hypot(dx, dy, dz) || 1, q = this.tracers && (this.tracers.find((t) => t.t <= 0) || this.tracers[0]);
    if (q) { q.t = 0.09; q.m.visible = true; q.m.position.set(sx + dx / 2, sy + dy / 2, sz + dz / 2); q.m.lookAt(tx, ty, tz); q.m.scale.set(1, 1, Math.min(len, 90)); }
    const cd = Math.hypot(sx - this.camera.position.x, sz - this.camera.position.z); A.sfx.shot(0, Math.max(0.25, 1 - cd / 140));
    this.particles.emit(sx, sy, sz, 3, { color: '#ffd23f', speed: 2, up: 0.5, life: 0.1, size: 0.25 });
    if (hit) { this.hurtFx(0.3); this.shake = Math.max(this.shake || 0, 0.18); }
  }
  pointCamera(yaw) { this.camYaw = yaw; this.camInit = false; }
  hurtFx(k) { if (this.over || this.finished || this.victory > 0 || (this.mission && this.mission.cs && (this.mission.cs.over || (this.mission.cs.dropping && this.mission.cs.drop && this.mission.cs.drop.ph === 'plane')))) return; this.hurt = Math.min(1, Math.max(this.hurt || 0, 0.15) * 0.5 + Math.max(0.12, k) * 0.8 + (this.hurt || 0) * 0.3); if (k >= 0.25 && A.voice && A.voice.pain && performance.now() - (this._painAt || 0) > 4000) { this._painAt = performance.now(); A.voice.pain(0.45); } }
  hurtTick(dt) { const el = $('hurt'); if (!el) return; if (this.hurt > 0.01) { this.hurt = Math.max(0, this.hurt - dt * 0.45); el.style.opacity = String(Math.min(0.85, this.hurt * 0.85)); } else if (el.style.opacity !== '0') { this.hurt = 0; el.style.opacity = '0'; } }
  // the sounds and sparks of a hit on a car: glass, tyre or body (code from cardamage.hitCode)
  carHitFx(code, x, z) {
    const zone = code & 3, d = Math.hypot(x - this.camera.position.x, z - this.camera.position.z), v = Math.max(0.25, 1 - d / 60);
    if (zone === 0) A.sfx.glass(v); else if (zone === 2) A.sfx.hiss(v); else A.sfx.metal(v);
    this.particles.emit(x, zone === 2 ? 0.3 : 1.0, z, zone === 0 ? 9 : 6, { color: zone === 0 ? '#dff4ff' : '#ffd23f', speed: 4, up: 2, life: 0.3, size: 0.14 });
  }
  // a swing with the bat at a car in front of me: cracks glass or dents the body
  batCar(b, fx, fz) {
    const reach = 2.7, cand = []; if (this.tai) for (const c of this.tai.cars) if (c.mode !== 'gone' && c.vis) cand.push({ c, st: c.st, tai: true }); for (const c of this.cars) if (c !== this.drive && c.st.hl) cand.push({ c, st: c.st, tai: false });
    for (const q of cand) { const st = q.st, dx = st.x - b.x, dz = st.z - b.z; if (dx * dx + dz * dz > 49) continue;
      for (let d = 0.8; d <= reach; d += 0.15) { const px = b.x + fx * d, pz = b.z + fz * d, rx = px - st.x, rz = pz - st.z, f = Math.sin(st.yaw), g = Math.cos(st.yaw), lz = rx * f + rz * g, lx = -rx * g + rz * f;
        if (Math.abs(lz) < (st.hl || 2.3) + 0.1 && Math.abs(lx) < (st.hw || 1) + 0.1) { const zone = Math.random() < 0.6 ? 0 : 3, code = hitCode(st, px, pz, zone === 0 ? 1.2 : 0.65, zone); if (q.tai) { this.tai.hit(q.c); const ix = this.tai.cars.indexOf(q.c); if (this.multi && !this.simHost) this.evt({ k: 'cd', c: ix, d: code }); else addHit(st, code); } else addHit(st, code); this.carHitFx(code, px, pz); return true; } } }
    return false;
  }
  // the aim circle: size follows the weapon's spread, turns red when a person is under it; the AUTO AIM button shows if the lock-on is on
  xhairTick() {
    { const px = !!(this.drive && this.paxMode); if (document.body.classList.contains('paxing') !== px) document.body.classList.toggle('paxing', px); }   // v659: a passenger gets the gun buttons (see style.css .paxing)
    const w = this.weapon, W = w && WEAPONS[w], show = !!W && !W.melee && !(this.drive && !this.paxMode) && !this.over && !this.finished, el = $('xhair')   /* v506: every gun (the sniper rifle and the AK49 too, with or without a telescope) shows the crosshair whenever the scope view is NOT up (body.scoped hides it) */, bd = document.body;
    if (bd.classList.contains('xh') !== show) bd.classList.toggle('xh', show);
    const lk = aaLocked(); if (document.body.classList.contains('aa-lock') !== lk) document.body.classList.toggle('aa-lock', lk); const ab = $('b-auto'); if (ab) { ab.classList.toggle('on', !!aaOn()); ab.classList.toggle('lock', lk); const em = ab.querySelector('em'); if (em) em.textContent = lk ? 'LOCK' : aaOn() ? 'ON' : 'OFF'; }
    if (!show || !el) return;
    const px = Math.round(28 + W.spread * 280); if (el._px !== px) { el._px = px; el.style.width = el.style.height = px + 'px'; el.style.margin = (-px / 2) + 'px 0 0 ' + (-px / 2) + 'px'; }
    let on = false; const b = this.me.body, yaw = Number.isFinite(this.camYaw) ? this.camYaw + Math.PI : b.yaw;
    if (this.peds) for (const p of this.peds.list) { if (!p.actor || !p.actor.group.visible || p.st === 'gone' || p.st === 'fly' || p.hp <= 0) continue; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < 1.5 || d > W.range) continue; let da = Math.atan2(dx, dz) - yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < (aaOn() ? 0.42 : 0.06) + 0.4 / d) { on = true; break; } }
    if (!on && this.wanted) for (const o of this.wanted.foot) { if (o.dead) continue; const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz) || 1; if (d > W.range) continue; let da = d < 1.5 ? 0 : Math.atan2(dx, dz) - yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < (aaOn() ? 0.42 : 0.06) + 0.4 / d) { on = true; break; } }
    const rel = this.reloadT > 0 || this.wallet.mag(w) <= 0;
    el.classList.toggle('hit', on && !rel); el.classList.toggle('rel', rel);
  }
  // R: reload now, any time (also in the middle of shooting) when the magazine is not full and there is a spare one
  reload() {
    if (this.downed) return false;
    { const cs = this.mission && this.mission.cs; if (cs && cs.using && cs.cancelUse) { cs.cancelUse('HEALING CANCELLED  -  the item is not used up'); return true; } }   /* v798: R (laptop) / the reload button cancels a heal that is running (first aid kit, bandage...) - nothing is used up */
    const w = this.weapon, W = w && WEAPONS[w]; if (!W || W.melee || W.grenade || (this.drive && !this.paxMode) || this.over || this.reloadT > 0 || this.healing()) return false;
    if (this.wallet.mag(w) >= this.wallet.cap(w) || this.wallet.reserve(w) <= 0) return false;
    this.reloadT = this.reloadTot = W.reload || 1.5; this.fireHeld = false; A.sfx.click(); this.updateAmmoHud(); return true;
  }
  toggleFireMode(w0) { const w = w0 || this.weapon, W = w && WEAPONS[w]; if (!W || !W.auto) { this.toast('Single shot only on this weapon'); return; } if (!this.fmSingle) this.fmSingle = {}; this.fmSingle[w] = !this.fmSingle[w]; this.single = !!this.fmSingle[this.weapon]; this.toast((W.name || w.toUpperCase()) + ' FIRE MODE: ' + (this.fmSingle[w] ? 'SINGLE' : 'AUTO')); const b = $('a-fmode'); if (b) b.classList.toggle('on', !!this.single); }   /* v814: one fire mode PER GUN (the chip on each gun slot on a phone) */
  // the point the crosshair (screen centre) looks at: along the camera ray, down to the ground when it points down, 40+ m ahead otherwise
  attRecoil(w, W) {   // v538: what the attached parts do to the recoil (1 = nothing attached). this.att = { grip, muzzle, stock } is filled by the attachment system; the numbers follow PUBG
    const cs0 = this.mission && this.mission.cs, a = this.att || (cs0 && cs0.silMine ? { muzzle: 'sup' } : null); let v = 1, h = 1; const am = cs0 && cs0.attMul ? cs0.attMul() : null; if (!a) return am ? { v: am.v, h: am.h } : { v, h };   /* v687: a fitted suppressor takes the PUBG 'sup' recoil factor */
    const G = { vertical: [0.85, 1.0], angled: [1.0, 0.82], half: [0.9, 0.9], thumb: [0.93, 0.95] }[a.grip], M = { comp: [0.85, 0.85], flash: [0.93, 0.93], sup: [0.96, 0.96], brake: [0.88, 0.9] }[a.muzzle], S = { tactical: [0.92, 0.92], cheek: [0.9, 0.9] }[a.stock];
    for (const q of [G, M, S]) if (q) { v *= q[0]; h *= q[1]; } if (am) { v *= am.v; h *= am.h; } return { v, h };
  }
  spreadK() {   // v289 PUBG: bullets go where the crosshair is when you aim down the sights; hip fire is a wide cone, moving opens it, crouching / lying closes it
    const b = this.me.body, mv = Math.hypot(b.vx || 0, b.vz || 0); let k = this.aiming ? 0.18 : 0.5; if (mv > 1.2) k *= 1.35; if (this.prone) k *= 0.55; else if (this.crouch) k *= 0.75; if (this.drive && this.paxMode) k *= 1 + Math.min(2.2, Math.abs(this.drive.st.speed || 0) / 7);   /* v659 PUBG: shots from a MOVING vehicle sway badly (about x3 at 50 km/h), parked is like standing */ return k;
  }
  crosshairPoint(range) {
    const cam = this.camera; if (!cam) return null; const d = new THREE.Vector3(); cam.getWorldDirection(d); const cp = cam.position, gy = this.world && this.world.terrain ? this.world.terrain(cp.x + d.x * 20, cp.z + d.z * 20) : 0;
    let t = d.y < -0.02 ? Math.min((cp.y - gy) / -d.y, range + 20) : Math.min(60, range + 20); t = Math.max(6, t);
    return new THREE.Vector3(cp.x + d.x * t, cp.y + d.y * t, cp.z + d.z * t);
  }
  // the tip of the barrel in the world (null when the gun is not in the hand yet)
  muzzleWorld() {
    try { const m = this.me.model, W = m && m.ch && m.ch.wmesh && m.ch.wmesh[this.weapon]; if (!W || !m.ch.gun || !m.ch.gun.visible) return null;
      W.updateWorldMatrix(true, true); const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(W.getWorldQuaternion(new THREE.Quaternion())), o = W.getWorldPosition(new THREE.Vector3()), box = new THREE.Box3().setFromObject(W);
      let far = 0; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) far = Math.max(far, (x - o.x) * dir.x + (y - o.y) * dir.y + (z - o.z) * dir.z);
      return o.add(dir.multiplyScalar(Math.max(0.2, far))); } catch { return null; }
  }
  /* v853 GRENADE LAUNCHER (under-barrel, rifles only: AK / AK-49 / M4). Key Y or the GL button switches the rifle between BULLETS and GRENADES; FIRE then shoots a grenade along the crosshair (fast, flat arc), it bounces and blows up 1.5 s after it leaves the barrel. Ammo = the grenades in the bag, one shot every 2.5 s. Same flight / blast / network messages as a thrown grenade. */
  glCan() { return !!(this.jang && this.weapon && GL_GUNS.has(this.weapon) && !this.drive && !this.over); }
  glSync() { const ok = this.glCan(); document.body.classList.toggle('gl-ok', ok); const b = $('a-gl'); if (b) b.classList.toggle('on', !!(ok && this.glOn)); }
  toggleGL() {
    if (!this.jang || this.over || this.menuOpen) return; if (!this.glCan()) { this.toast && this.toast('GRENADE LAUNCHER: take a rifle (AK / AK-49 / M4) in your hands first'); return; }
    this.glOn = !this.glOn; A.sfx.click(); this.glSync(); this.updateAmmoHud();
    this.toast && this.toast(this.glOn ? 'GRENADE LAUNCHER ON - FIRE shoots a grenade  (' + this.glNades() + ' left)' : 'BULLETS - normal rifle fire');
  }
  glNades() { const cb = this.wallet && this.wallet.cb; return cb ? cb.nades | 0 : (this.wallet && this.wallet.nades | 0); }
  fireGL() {
    const nw = performance.now(); if (nw < (this._glT || 0) || this.reloadT > 0) return false;
    if (!(this.glNades() > 0)) { this._glT = nw + 600; if (!(this.jang && this._dry)) { this._dry = true; A.sfx.empty && A.sfx.empty(); this.toast && this.toast('NO GRENADES for the launcher - pick some up, or press Y for bullets'); } return false; }
    if (!this.wallet.useNade()) return false;
    this._glT = nw + 2500; this.fireCd = 0.5; this.shootT = 0.55; this.aimT = 1.8;
    const b = this.me.body; if (Number.isFinite(this.camYaw)) b.yaw = this.camYaw + Math.PI;
    const aimP = this.crosshairPoint(80); if (!aimP) return false;
    const ang = Math.atan2(aimP.x - b.x, aimP.z - b.z), fx = Math.sin(ang), fz = Math.cos(ang);
    const sx = b.x + fx * 0.6, sy = b.y + (this.prone ? 0.55 : this.crouch ? 1.05 : 1.5), sz = b.z + fz * 0.6;
    const SPD = 32, G = 7; let tx = aimP.x, ty = aimP.y, tz = aimP.z; { const D0 = Math.hypot(tx - sx, tz - sz), K = (SPD * 1.2) / Math.max(1, D0); if (K < 1) { tx = sx + (tx - sx) * K; tz = sz + (tz - sz) * K; ty = sy + (ty - sy) * K; } }   /* a far crosshair: the grenade flies along the same line and is in the air for at most 1.2 s */
    const D = Math.max(1, Math.hypot(tx - sx, tz - sz)), t = Math.max(0.12, D / SPD);
    let vx = (tx - sx) / t, vz = (tz - sz) / t, vy = (ty - sy + 0.5 * G * t * t) / t; const hv = Math.hypot(vx, vz); if (hv > SPD * 1.05) { vx *= SPD / hv; vz *= SPD / hv; } vy = clamp(vy, -30, 30);
    const n = this.spawnNade(sx, sy, sz, vx, vy, vz, true); n.gl = true; n.t = 1.5; n.spin = 14;
    this.particles && this.particles.emit(sx + fx * 0.3, sy, sz + fz * 0.3, 8, { color: '#cfcfcf', speed: 2.5, up: 0.8, life: 0.4, size: 0.25, gravity: 0 });
    this.camPitch = clamp(this.camPitch - 0.03, -0.8, this.pmax()); A.sfx.shotgunShot ? A.sfx.shotgunShot() : A.sfx.shot(0, 1);
    if (this.multi || (this.jangTeam && this.jangTeam.net)) app.net.send({ t: 'gr', k: 1, gl: 1, ft: 1.5, x: +sx.toFixed(2), y: +sy.toFixed(2), z: +sz.toFixed(2), vx: +vx.toFixed(2), vy: +vy.toFixed(2), vz: +vz.toFixed(2) });
    this.updateAmmoHud(); return true;
  }
  fire() { this.phoneAway(); if (this.ladR) return;
    if (this.downed) return false;
    const w = this.weapon, W = w && WEAPONS[w]; if (!W || W.melee || (this.drive && !this.paxMode) || this.over || this.finished || this.levelTime < 0 || this.me.body.stun > 0 || this.jack || this.healing()) return false;
    if (this.drive) this.lookT = Math.max(this.lookT, 2.5);   /* v659: a passenger who shoots keeps his own free view (the camera does not swing back to the driver's heading in the middle of a burst) */
    if (OPT.ammo && this.wallet.s && !this.wallet.cb) { const s = this.wallet.s; s.mag[w] = W.mag; if (!(s.ammo[w] > 0)) s.ammo[w] = W.ammoPack || 30; }   // unlimited ammo switch
    if (this.glOn && GL_GUNS.has(w)) return this.fireGL();   /* v853: GRENADE LAUNCHER mode: the same button fires a grenade instead of a bullet */
    if (this.fireCd > 0 || this.reloadT > 0) return false;
    if (this.wallet.mag(w) <= 0) { if (this.wallet.reserve(w) > 0) { this.reloadT = this.reloadTot = 1.3; A.sfx.empty && A.sfx.empty(); A.sfx.click(); this.updateAmmoHud(); } else { this.fireCd = 0.3; if (!(this.jang && this._dry)) { this._dry = true; A.sfx.empty && A.sfx.empty(); } } return false; }   /* v878 (Jang): an empty gun clicks ONCE per press, not every 0.3 s while FIRE is held or stuck */
    this._adsKick = 1; this.wallet.shoot(w); {   /* v538 PUBG-style recoil: the FIRST shots kick little, a long spray climbs (about +55% by the 10th bullet), the sideways sway keeps a direction for ~7 shots then may flip, standing > crouching > lying, aiming down the sights steadies it, and the attachments (grips / muzzle / stock) scale it */
    const nw = performance.now(); if (nw - (this._rcT || 0) > 380) this._rcN = 0; this._rcT = nw; const n = this._rcN = (this._rcN || 0) + 1;
    if (n === 1 || n % 7 === 0) this._rcDir = Math.random() < 0.5 ? -1 : 1;
    const A = this.attRecoil(w, W), ramp = W.auto ? 0.8 + 0.45 * Math.min(1, (n - 1) / 10) : 1, st = (this.prone ? 0.6 : this.crouch ? 0.8 : 1) * (this.aiming ? 0.85 : 1) * (this.drive && this.paxMode ? 1 + Math.min(1.2, Math.abs(this.drive.st.speed || 0) / 14) : 1);
    const rv = (W.recoil || 0.01) * (W.auto && !W.scope ? 0.7 : 1) * ramp * st * A.v, rh = (W.recoil || 0.01) * st * A.h;
    this.recoilAcc = Math.min(W.auto ? 0.17 : 0.25, (this.recoilAcc || 0) + rv); this.camPitch = clamp(this.camPitch - rv, -0.8, this.pmax());
    this.camYaw += (this._rcDir * 0.35 + (Math.random() - 0.5) * 0.7) * rh * (W.auto ? 0.9 : 0.6);
  } this.fireCd = W.rate; this.shootT = 0.55; this.aimT = 1.8; this.updateAmmoHud();
    const b = this.me.body; if (Number.isFinite(this.camYaw)) b.yaw = this.camYaw + Math.PI;
    const aimP = this.crosshairPoint(W.range), mz = this.muzzleWorld();
    let lnx = Math.cos(this.camYaw) * (this.leanV || 0) * 0.6, lnz = -Math.sin(this.camYaw) * (this.leanV || 0) * 0.6;   /* v352: the bullet leaves 0.6 m to the side (was 0.9: too far out of cover) */
    if ((lnx || lnz) && this.mission && this.mission.cs && this.mission.cs.sim) { try { if (cmbHitsSolid(this.mission.cs.sim.L, b.x + lnx - CMB.x, b.z + lnz - CMB.z, 0.15, b.y)) { lnx = 0; lnz = 0; } } catch (e) { /* noop */ } }   /* v295: leaning INTO a wall: the leaned point would be inside it and every bullet died there (you could not fire while peeking next to a wall): shoot from the body instead */   /* v264: leaning out round a corner: the bullet leaves from the LEANED body, not from behind the wall */
    /* v295: the lean offset is known BEFORE the aim is worked out, so every aim (crosshair, auto-aim lock) is computed from where the bullet really starts */
    const sprd = (Math.random() - 0.5) * 2 * W.spread * this.spreadK(); let ang = (aimP && Math.hypot(aimP.x - b.x, aimP.z - b.z) > 4 ? Math.atan2(aimP.x - b.x, aimP.z - b.z) : b.yaw) + sprd; const ang0 = ang;   // the shot goes where the crosshair is (the camera sits over the shoulder: shooting along the body used to miss it sideways)
    /* v289 PUBG style on the COMBAT island: with AUTO AIM on, a bot (a pixel or two from the crosshair, within about 5 degrees) is locked on: the bullet goes to his chest, only a tiny wobble is left */
    if (aaOn() && this.mission && this.mission.cs && this.mission.cs.active && this.mission.cs.sim) { let bd4 = 9; this._asB = null; for (const bt of this.mission.cs.sim.bots) { if (!bt.alive) continue; const dx = CMB.x + bt.x - b.x, dz = CMB.z + bt.z - b.z, d = Math.hypot(dx, dz); if (d < 1.5 || d > W.range) continue; let da = Math.atan2(dx, dz) - ang; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < Math.max(0.04, Math.min(0.2, 0.7 / d)) && da < bd4) { bd4 = da; this._asB = bt;   /* v537: the assist cone is as wide as the body: at 4 m the old 2-degree cone was narrower than a bot, so a spray at point-blank went past him (a pistol tap still hit) */ ang = Math.atan2(dx - lnx, dz - lnz) + (Math.random() - 0.5) * 2 * W.spread * 0.35 * Math.max(0.4, this.spreadK() / 0.5); } } }   /* v562: the lock-on wobble also closes when you aim down the sights / crouch (it was always the hip-fire size) */
    // aim assist: lock on to the nearest person in front of the muzzle (a thumb on a phone cannot aim precisely)
    if (this.peds && aaOn()) { let bd = 0.42; for (const p of this.peds.list) { if (!p.actor || !p.actor.group.visible || p.st === 'gone' || p.st === 'fly' || p.hp <= 0) continue; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < 1 || d > W.range) continue; let da = Math.atan2(dx, dz) - b.yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < bd) { bd = da; ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * W.spread; } } }
    if (this.wanted && aaOn()) { let bd2 = 0.42; for (const o of this.wanted.foot) { if (o.dead) continue; const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz); if (d > W.range) continue; let da = d < 1.2 ? 0 : Math.atan2(dx, dz) - b.yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < bd2) { bd2 = da; ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * W.spread * 0.5; } } }   // officers too (and one right at your chest cannot be missed)
    const zomOn = !!(this.mission && (this.mission.mission === 'zombie' || this.mission.mission === 'poli') && this.mission.zs && this.mission.zs.active);
    if (zomOn && aaOn()) { let bd3 = 0.4; for (const z of this.mission.zs.list()) { const dx = z.x - b.x, dz = z.z - b.z, d = Math.hypot(dx, dz); if (d > W.range) continue; let da = d < 1.2 ? 0 : Math.atan2(dx, dz) - b.yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < bd3) { bd3 = da; ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * W.spread * 0.6; } } }   // zombies too
    const thiefTs = this.mission && this.mission.mission === 'thief' && this.mission.phase === 'run' && this.mission.ts && this.mission.ts.exposed ? this.mission.ts : null;
    if (thiefTs && aaOn()) { const dx = thiefTs.px - b.x, dz = thiefTs.pz - b.z, d = Math.hypot(dx, dz); if (d > 1 && d < W.range) { let da = Math.atan2(dx, dz) - b.yaw; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < 0.45) ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * W.spread * 0.8; } }   // aim assist on the gunman when he is out in the open
    const fx = Math.sin(ang), fz = Math.cos(ang), ox = b.x + lnx + fx * 0.7, oz = b.z + lnz + fz * 0.7, oy = b.y + (this.drive && this.paxMode ? (() => { const u = this.drive.mesh && this.drive.mesh.userData; return ((u && (u.seatY || (u.seat && u.seat.y))) || 0.6) + 0.62; })() : this.prone ? 0.35 : this.crouch ? 1.0 : 1.45);   /* v659: a passenger shoots from seat height */
    let len = W.range, hc = -1;
    let shotAt = -1;
    if (this.peds) { const h = this.peds.shoot(ox, oz, fx, fz, W.range, W.dmg, (p, dead, d) => { this.earn(dead ? PAY.kill : PAY.hit); this.crime(dead ? 'kill' : 'hit', p.x, p.z); this.particles.emit(p.x, 1.2, p.z, 8, { color: '#ff5a4a', speed: 3, up: 2, life: 0.35, size: 0.2 }); }); if (h) { len = h.d; shotAt = h.p.i; } }
    if (this.mission && this.mission.cs && this.mission.cs.active) {
      const aab = aaOn() && ang !== ang0 ? this._asB : null;   /* v562: LOCKED on a bot this shot (auto aim): the bullet now goes through the SAME ballistic path as a normal shot (a sloped line from the gun to his chest, hills and height are tested); it used to take the old flat-bullet path - a bot on higher ground was hidden behind the slope and a bot below the floor line was never reached = 'the bot takes no damage' */
      if ((ang === ang0 || aab) && this.camera && aimP) {   /* v292 PUBG: the bullet follows the CAMERA ray (the line through the crosshair) plus the weapon spread: the old trace ran from the body to a point near the crosshair, so a target ON the crosshair far away was missed sideways (the camera sits over the shoulder). It starts where the player stands on that ray, so a wall behind you never blocks it. */
        const cp = this.camera.position, ddx = aimP.x - cp.x, ddz = aimP.z - cp.z, dl = Math.hypot(ddx, ddz) || 1, ca = aab ? ang : Math.atan2(ddx, ddz) + sprd, cx = Math.sin(ca), cz = Math.cos(ca), t0 = aab ? 0 : Math.max(0, (b.x + lnx - cp.x) * cx + (b.z + lnz - cp.z) * cz), sx0 = aab ? b.x + lnx : cp.x + cx * t0, sz0 = aab ? b.z + lnz : cp.z + cz * t0,
          inW = aab ? false : (() => { try { if (cmbHitsSolid(this.mission.cs.sim.L, sx0 - CMB.x, sz0 - CMB.z, 0.05, b.y)) return true; const lx = sx0 - (b.x + lnx), lz = sz0 - (b.z + lnz), ll = Math.hypot(lx, lz); return ll > 0.08 && cmbRayWalls(this.mission.cs.sim.L, b.x + lnx - CMB.x, b.z + lnz - CMB.z, lx / ll, lz / ll, ll, 1.3, b.y + 1.3) < ll - 0.04; } catch (e) { return false; } })();   /* v858: the bullet starts on the CAMERA line (over the shoulder). Next to a room CORNER / a door frame that point can be on the OTHER side of the wall from the body, so the bullet flew out through the corner: now the link body -> start point must be free of walls too, else the bullet leaves the body */
        let ox2 = sx0, oz2 = sz0, dx2 = cx, dz2 = cz;
        if (inW) { const px = cp.x + cx * 80, pz = cp.z + cz * 80, bx0 = b.x + lnx, bz0 = b.z + lnz, l2 = Math.hypot(px - bx0, pz - bz0) || 1; ox2 = bx0; oz2 = bz0; dx2 = (px - bx0) / l2; dz2 = (pz - bz0) / l2; }   /* v295: hugging a wall the camera (over the shoulder) can sit a few cm inside it and every bullet died there: then the bullet leaves the BODY and flies to the far end of the crosshair line */
        let bal; { const hh = Math.hypot(aimP.x - cp.x, aimP.z - cp.z); if (!inW && hh > 1) { const ab = aab; if (ab) { const gyb = ab.y != null ? ab.y : cmbHt(ab.x, ab.z), Hb = [1.8, 1.25, 0.6][ab.stn | 0], aa = Math.max(1, Math.hypot(CMB.x + ab.x - ox2, CMB.z + ab.z - oz2)), kk = bulletK(w), cy = gyb + Hb * (0.62 + (Math.random() - 0.5) * 0.8), h0 = Math.max(oy - 0.15, Math.min(cp.y, oy + 0.9));   /* the line starts at CAMERA height (what you see over a ridge), at most 0.9 m above the eye */ bal = { y: h0, sl: (cy + kk * aa * aa - h0) / aa, k: kk }; }   /* v562: a sloped line from the gun to his chest (it was a LEVEL line at his height: a bot below you was under the floor at your feet) */ else { const sl = (aimP.y - cp.y) / hh; bal = { y: cp.y + sl * t0, sl, k: bulletK(w) }; } } }   /* v313 + v331: bullet drop + HEIGHT always counts now (a bot has a head and a body); the auto-aim assist (3 degrees) lines the bullet up with his chest, with a small wobble so a headshot is rare */
        const dd0 = this.mission.cs.shoot(ox2, oz2, dx2, dz2, W.range + (aab ? 0 : dl), W.dmg, w, oy - 0.15, bal);
        if (dd0 >= 0) { const hx = ox2 + dx2 * dd0, hz = oz2 + dz2 * dd0, cd = Math.max(0.05, (hx - ox) * fx + (hz - oz) * fz); if (cd < len) len = cd; } }
      else { const cd0 = this.mission.cs.shoot(b.x + lnx, b.z + lnz, fx, fz, len + 0.7, W.dmg, w, oy - 0.15), cd = cd0 >= 0 ? Math.max(0.05, cd0 - 0.7) : -1; if (cd >= 0 && cd < len) len = cd; } }
    if (zomOn) { const zd = this.mission.zs.shoot(ox, oz, fx, fz, len, w); if (zd >= 0 && zd < len) { len = zd; shotAt = shotAt; } }
    if (this.mission && this.mission.mission === 'thief' && this.mission.phase === 'run' && this.mission.ts && this.mission.ts.snap && this.mission.ts.snap.st === 'ambush') {   // the summit: trees and boulders stop bullets; the gunman is hit only while he is out in the open
      const ts = this.mission.ts; let stop = len;
      for (const cv of SUMMIT.covers) { const dx = cv.x - ox, dz = cv.z - oz, a2 = dx * fx + dz * fz, pr = Math.abs(-dx * fz + dz * fx); if (a2 > 0.3 && a2 < stop && pr < cv.r * 0.8) stop = a2 - cv.r * 0.4; }
      if (ts.exposed) { const dx = ts.px - ox, dz = ts.pz - oz, a = dx * fx + dz * fz, pr = Math.abs(-dx * fz + dz * fx);
        if (a > 0.8 && a < stop && pr < 0.7 + a * 0.012) { stop = a; this.mission.send({ t: 'm_hit', dmg: W.dmg }); A.sfx.bonk && A.sfx.bonk(); this.particles.emit(ts.px, 1.3 + (ts.ground ? ts.ground(ts.px, ts.pz) : 0), ts.pz, 9, { color: '#ff5a4a', speed: 3, up: 2, life: 0.35, size: 0.2 }); } }
      if (stop < len) { len = Math.max(0.5, stop); this.particles.emit(ox + fx * len, oy, oz + fz * len, 5, { color: '#cfc7b4', speed: 2.5, up: 1.5, life: 0.35, size: 0.18 }); }
    }
    let hcode = -1;
    { // cars: the box of the car decides if the bullet meets it (nearest first); the aim height decides WHAT it hits: low = a tyre, high = glass, between = the body
      const drop = (this.camPitch - (NO_TEXT ? 0.17 : 0.34)) * 0.9, hAt = (a) => Math.max(0.1, Math.min(2, oy - drop * a));
      const hitBox = (st, dd) => { const dx = ox + fx * dd - st.x, dz = oz + fz * dd - st.z, f = Math.sin(st.yaw), g = Math.cos(st.yaw), lz = dx * f + dz * g, lx = -dx * g + dz * f; return Math.abs(lz) < (st.hl || 2.3) + 0.05 && Math.abs(lx) < (st.hw || 1) + 0.05; };
      const test = (st) => { const dx = st.x - ox, dz = st.z - oz, a0 = dx * fx + dz * fz; if (a0 < 0.5 || a0 - 3.5 > len || Math.abs(-dx * fz + dz * fx) > 3.2) return -1; for (let dd = Math.max(0.3, a0 - 3.4); dd < Math.min(len, a0 + 0.2); dd += 0.12) if (hitBox(st, dd)) return dd; return -1; };
      let best = null, bd = len;
      if (this.tai) for (const c of this.tai.cars) { if (c.mode === 'gone' || !c.vis) continue; const dd = test(c.st); if (dd >= 0 && dd < bd) { bd = dd; best = { c, tai: true }; } }
      for (const c of this.cars) { if (c === this.drive || !c.st.hl) continue; const dd = test(c.st); if (dd >= 0 && dd < bd) { bd = dd; best = { c, tai: false }; } }
      if (best && !best.tai && this.mission && this.mission.mission === 'snipe' && this.mission.phase === 'run' && best.c === this.mission.ss.truck && this.mission.ss.snap && (this.mission.ss.snap.k[4] === 2 || this.mission.ss.snap.k[4] === 5)) { this.mission.send({ t: 'm_hit', dmg: W.dmg }); }   // a bullet anywhere on the rolling tanker
      else if (best && !best.tai && this.mission && this.mission.mission === 'snipe' && this.mission.phase === 'run' && best.c === this.mission.ss.truck && this.mission.ss.snap && this.mission.ss.snap.k[4] < 2 && (this.toastT || 0) < performance.now()) { this.toastT = performance.now() + 2500; this.toast('HOLD FIRE - the driver is still in the tanker. Shoot after he jumps out!'); }
      if (best) { len = bd; const st = best.c.st, code = hitCode(st, ox + fx * bd, oz + fz * bd, hAt(bd)); hcode = code;
        this.crime('car', st.x, st.z);
        if (best.tai) { this.tai.hit(best.c); hc = this.tai.cars.indexOf(best.c); if (!this.multi || this.simHost) { addHit(st, code); if (!st.wreck) st.hp = Math.max(0, (st.hp === undefined ? 100 : st.hp) - Math.max(6, (W.dmg || 1) * 9)); } }   // (AI cars wear down the same way) else { addHit(st, code); if (st.hp !== undefined && !st.wreck && !(this.mission && this.mission.mission === 'snipe' && best.c === this.mission.ss.truck)) st.hp = Math.max(0, st.hp - Math.max(6, (W.dmg || 1) * 9)); }   // bullets wear a car down: cracks -> white smoke -> black smoke -> flames -> burnt-out black wreck
        this.carHitFx(code, ox + fx * bd, oz + fz * bd); }
    }
    this.crime('shot', b.x, b.z);
    if (this.wanted) { const wh = this.wanted.shoot(ox, oz, fx, fz, len, W.dmg); if (wh >= 0 && wh < len) len = Math.max(0.5, wh); }
    if (this.copGhosts && this.multi) { const gh = this.copGhosts.shoot(ox, oz, fx, fz, len); if (gh && gh.d < len) { len = Math.max(0.5, gh.d); this.hitGhostCop(gh, W.dmg); } }
    // tracer + muzzle flash + bang
    // the streak starts AT THE BARREL (the flame comes out of the gun) and points at the crosshair, up or down as well
    const sx = mz ? mz.x : ox, sy = mz ? mz.y : oy, sz = mz ? mz.z : oz, ex = ox + fx * len, ez = oz + fz * len, hd = Math.max(0.5, Math.hypot(ex - sx, ez - sz));
    let ey = sy; if (aimP) { const ah = Math.max(1, Math.hypot(aimP.x - sx, aimP.z - sz)); ey = sy + (aimP.y - sy) / ah * hd; } ey = Math.max(this.world && this.world.terrain ? this.world.terrain(ex, ez) + 0.05 : 0.05, Math.min(sy + 40, ey));
    const tl = Math.max(0.5, Math.hypot(ex - sx, ey - sy, ez - sz)), q = this.tracers.find((t) => t.t <= 0) || this.tracers[0];
    if (q) { q.t = 0.07; q.m.visible = true; q.m.rotation.order = 'YXZ'; q.m.position.set((sx + ex) / 2, (sy + ey) / 2, (sz + ez) / 2); q.m.rotation.set(-Math.atan2(ey - sy, hd), Math.atan2(ex - sx, ez - sz), 0); q.m.scale.set(1, 1, Math.min(tl, 60)); }
    { const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.glassShot) {   /* v702: a window right in front of you did not break: the glass line started at the BARREL, which can already be past the pane (arms forward, 0.7 m ahead of the body), so the pane was never crossed; far panes were. The line now starts at the body (same bullet line, extended back) and runs 0.35 m past the stop point (a wall hit ends the bullet at the frame, just before the glass plane) */
          const gdx = ex - sx, gdz = ez - sz, gl2 = gdx * gdx + gdz * gdz || 1, bx0 = b.x + lnx, bz0 = b.z + lnz, tb = Math.min(0, ((bx0 - sx) * gdx + (bz0 - sz) * gdz) / gl2), gl = Math.sqrt(gl2), te = 0.35 / gl;
          cs.glassShot(sx + gdx * tb, sy + (ey - sy) * tb, sz + gdz * tb, sx + gdx * (1 + te), ey + (ey - sy) * te, sz + gdz * (1 + te)); } if (cs && cs.on && cs.hall && cs.trainShot) cs.trainShot(ex, ey, ez); }   /* v688: the training hall counts my hits on the target signs */   /* v351: JANG: my bullet shatters the windows it crosses */
    { const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.impactFx && hcode < 0) {   /* v624 JANG: dust where MY bullet lands: on the ground where the line goes down into it, on a wall / solid where it stopped (not on a bot or a car) */
        const gE = cmbHt(ex - CMB.x, ez - CMB.z), rawEy = aimP ? sy + (aimP.y - sy) / Math.max(1, Math.hypot(aimP.x - sx, aimP.z - sz)) * hd : sy;
        if (rawEy < gE - 0.05 && sy > gE) { const t = Math.max(0.02, Math.min(1, (sy - gE) / (sy - rawEy))); cs.impactFx(sx + (ex - sx) * t, cmbHt(sx + (ex - sx) * t - CMB.x, sz + (ez - sz) * t - CMB.z) + 0.05, sz + (ez - sz) * t, 0); }
        else if (len < W.range - 0.6 && !cs._hitB) cs.impactFx(ex, ey, ez, 1); } }
    const SUPP = !!(this.mission && this.mission.cs && this.mission.cs.silMine);   /* v687: a suppressor is fitted on my gun */
    const scF = !!(this.scoped && !this.drive);   /* v502: looking THROUGH a scope the camera is at the gun, so the flash / sparks filled the view: they are tiny there */
    if (!SUPP) this.particles.emit(sx, sy, sz, scF ? 1 : 4, { color: '#ffd23f', speed: 3, up: 0.5, life: 0.12, size: scF ? 0.06 : 0.3 }); if (this.mflash && mz && !SUPP) { const f = this.mflash; f.sp.position.set(sx, sy, sz); const k = (w === 'sniper' ? 0.7 : w === 'pistol' ? 0.38 : 0.55) * (scF ? 0.08 : 1); f.sp.scale.setScalar(k * (0.8 + Math.random() * 0.4)); f.sp.material.rotation = Math.random() * 6; f.sp.visible = true; f.t = 0.06; } { const wk = wcls(w); this.shake = Math.max(this.shake || 0, w === 'shotgun' ? 0.2 : wk === 'sniper' ? 0.16 : wk === 'ak' ? 0.07 : 0.05);
    SUPP && A.sfx.supShot ? A.sfx.supShot(0, 1.4, wk === 'sniper' ? 2 : wk === 'ak' ? 1 : 0) : wk === 'sniper' ? A.sfx.sniperShot() : w === 'shotgun' && A.sfx.shotgunShot ? A.sfx.shotgunShot() : wk === 'ak' ? A.sfx.akShot() : A.sfx.shot(); }
    if (this.jangTeam && this.jangTeam.net) this.jangTeam.net.send({ t: 'jf', x: +ox.toFixed(1), z: +oz.toFixed(1), w: (wcls(w) === 'ak' ? 1 : wcls(w) === 'sniper' ? 2 : 0) | (SUPP ? 4 : 0), r: +this.me.body.yaw.toFixed(3) });   // v241: the others hear my shot (v687: bit 4 = suppressed: they hear it only up to ~45 m, no flash)
    if (this.multi) { app.net.send({ t: 'fx', x: +ox.toFixed(2), y: +oy.toFixed(2), z: +oz.toFixed(2), dx: +fx.toFixed(3), dz: +fz.toFixed(3), l: +Math.min(len, 60).toFixed(1), w: wcls(w) === 'ak' || wcls(w) === 'sniper' ? 3 : 2 }); this.evt({ k: 'sh', ox: +ox.toFixed(2), oz: +oz.toFixed(2), fx: +fx.toFixed(3), fz: +fz.toFixed(3), range: W.range, dmg: W.dmg, c: hc, i: shotAt, d: hcode }); }
    return true;
  }
  // ---- the weapon store: step on the pad inside
  setupShopUI() { const x = $('shop-close'); if (x) x.onclick = () => { this.shopClosed = true; this.closeShop(); }; }
  updateShops(dt, b) {
    const P = ARMS.pad, d = Math.hypot(b.x - P.x, b.z - P.z), on = !this.drive && d < 1.9 && Math.abs(b.y - 0.25) < 1.2;
    if (on && !this.onArms) { this.onArms = true; if (!this.shopClosed) this.openShop(); }
    else if (this.onArms && (this.drive || d > 3.4)) { this.onArms = false; this.shopClosed = false; this.closeShop(); }
  }
  openShop() { const el = $('shop-ui'); if (!el) return; this.shopOpen = true; document.body.classList.add('m-open'); el.classList.remove('hidden'); this.shopSelect(this.shopSel || 'pistol', true); try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) { /* ignore */ } this.renderShop(); }
  // the preview pane on the left: the weapon of the row you touch turns slowly in a small lit window (only drawn while the shop is open)
  shopSelect(k, open) {
    const W = WEAPONS[k]; if (!W) return; this.shopSel = k; const cv = $('shop-prev-c'); if (!cv) return;
    if (!this.shopPrev) this.shopPrev = new ShopPreview(cv); const P = this.shopPrev; if (!P.ok) { const pn = $('shop-prev'); if (pn) pn.style.display = 'none'; return; }
    P.show(k); P.start(); $('sp-name').textContent = W.name;
    const ST = { bat: [0.35, 0.45, 0.05], pistol: [0.2, 0.4, 0.3], ak: [0.27, 1, 0.4], sniper: [1, 0.1, 1], grenade: [0.85, 0.15, 0.3] }[k] || [0.3, 0.3, 0.3], L = ['DAMAGE', 'SPEED', 'RANGE'];
    $('sp-stats').innerHTML = L.map((t, i) => '<span>' + t + '</span><i><b style="width:' + Math.round(ST[i] * 100) + '%"></b></i>').join('');
    if (!open) for (const r of document.querySelectorAll('.shop-row')) r.classList.toggle('sel', r.dataset.k === k);
  }
  closeShop() { const el = $('shop-ui'); if (el) el.classList.add('hidden'); if (this.shopPrev) this.shopPrev.stop(); if (this.shopOpen) { this.shopOpen = false; document.body.classList.remove('m-open'); tryLock(); } }
  renderShop() {
    const W = this.wallet, list = $('shop-list'); if (!list) return; $('shop-cash').textContent = fmtMoney(W.money); list.innerHTML = '';
    for (const k of WEAPON_ORDER) {
      if (WEAPONS[k].combatOnly) continue;
      const d = WEAPONS[k], owned = W.owns(k), row = document.createElement('div'); row.className = 'shop-row' + (this.shopSel === k ? ' sel' : ''); row.dataset.k = k; row.addEventListener('pointerdown', () => this.shopSelect(k)); row.addEventListener('pointerenter', () => { if (this.shopSel !== k) this.shopSelect(k); });
      const t = document.createElement('b'); t.textContent = d.name; const sm = document.createElement('small'); sm.textContent = d.desc + (owned && !d.melee ? '  •  ' + W.mag(k) + ' loaded, ' + W.reserve(k) + ' spare' : ''); const bx = document.createElement('span'); bx.className = 'sb';
      const btn = (label, fn, dis, alt) => { const e = document.createElement('button'); e.textContent = label; e.disabled = !!dis; if (alt) e.className = 'alt'; e.onclick = () => { fn(); this.renderShop(); }; bx.appendChild(e); };
      if (d.grenade) { sm.textContent = d.desc + '  \u2022  you carry ' + W.nades; btn('BUY 1 ' + fmtMoney(d.price), () => { if (W.buy(k)) { A.sfx.pickup(); this.updateAmmoHud(); this.syncAct(); } }, !W.canPay(d.price)); if (owned) btn(this.weapon === k ? 'EQUIPPED' : 'EQUIP', () => { this.equip(k); A.sfx.click(); this.updateAmmoHud(); }, this.weapon === k, true); }
      else if (!owned) btn('BUY ' + fmtMoney(d.price), () => { if (W.buy(k)) { this.weapon = k; this.syncAct(); A.sfx.pickup(); } }, !W.canPay(d.price));
      else { btn(this.weapon === k ? 'EQUIPPED' : 'EQUIP', () => { this.weapon = k; if (k === 'bat') { this.aiming = false; this.aimT = 0; } this.syncAct(); A.sfx.click(); }, this.weapon === k, true); if (!d.melee) btn('+' + d.ammoPack + ' AMMO ' + fmtMoney(d.ammoPrice), () => { if (W.buyAmmo(k)) A.sfx.pickup(); this.updateAmmoHud(); }, !W.canPay(d.ammoPrice)); }
      row.append(t, bx, sm); list.appendChild(row);
    }
    if (!this.jang) {   /* v858 GTA ONLY: the JETPACK row of the store (saved in the GTA wallet) */
      const d = GTA_JET, owned = W.hasJet(), row = document.createElement('div'); row.className = 'shop-row'; row.dataset.k = 'jetpack';
      const t = document.createElement('b'); t.textContent = d.name; const sm = document.createElement('small'); sm.textContent = d.desc; const bx = document.createElement('span'); bx.className = 'sb';
      const e = document.createElement('button'); e.textContent = owned ? 'OWNED  (J / JET)' : 'BUY ' + fmtMoney(d.price); e.disabled = owned || !W.canPay(d.price); e.onclick = () => { if (W.buyJet()) { A.sfx.pickup(); this.toast && this.toast(IS_TOUCH ? 'JETPACK BOUGHT - tap JET on the ground' : 'JETPACK BOUGHT - press J on the ground', 3); } this.renderShop(); }; bx.appendChild(e);
      row.append(t, bx, sm); list.appendChild(row);
    }
  }
  // ---- vehicle lights (L / the lights button): bright headlamps, tail lamps and a beam on the road
  toggleLights() { if (!this.drive || this.paxMode) return; this.lightsOn = !this.lightsOn; A.sfx.click(); this.applyLights(this.drive); }
  applyLights(c) {
    if (!c) return; const u = c.mesh.userData, on = this.lightsOn, m = u.hero && u.hero.mats;
    if (m && m.head) { if (m.head.userData.ei0 === undefined) m.head.userData.ei0 = m.head.emissiveIntensity; m.head.emissiveIntensity = on ? 3.2 : m.head.userData.ei0; }
    if (m && m.tail) { if (m.tail.userData.ei0 === undefined) m.tail.userData.ei0 = m.tail.emissiveIntensity; m.tail.emissiveIntensity = on ? Math.max(1.4, m.tail.userData.ei0 * 2) : m.tail.userData.ei0; const tw = m.tail.userData.twin; if (tw) tw.emissiveIntensity = on ? 1.6 : m.tail.userData.twin0; }
    if (!this.beam) {
      const sp = new THREE.SpotLight('#fff0c8', 5, 46, 0.46, 0.65, 1.1); sp.castShadow = false; const tg = new THREE.Object3D(); sp.target = tg;
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 20), new THREE.MeshBasicMaterial({ map: beamTexture(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); gl.rotation.x = -Math.PI / 2; gl.renderOrder = 6;
      this.beam = { sp, tg, gl };
    }
    const B = this.beam; if (B.sp.parent) B.sp.parent.remove(B.sp, B.tg, B.gl);
    if (on) { c.mesh.add(B.sp, B.tg, B.gl); B.sp.position.set(0, 0.85, 1.9); B.tg.position.set(0, 0.1, 24); B.gl.position.set(0, 0.07, 11.5); }
  }
  // ---- punch (works on foot in every mode): hits pedestrians and other players in front of you, never kills
  punch() {
    if (this.downed) return false;
    if (this.over || this.finished || this.levelTime < 0 || (this.drive && !this.paxMode) || (this.drive && !(this.meta.city && isGun(this.weapon))) || this.punchCd > 0 || this.me.body.stun > 0 || this.healing()) return false;   /* v659: a PASSENGER can shoot (guns only: no punching / throwing out of a moving car); the driver still cannot */
    if (loadScreen.visible) return false;   // v375: a tap through the loading screen must not throw a punch (and its shout)
    if (this.meta.city && isGun(this.weapon)) return this.fire();
    if (this.meta.city && this.weapon === 'grenade') return this.throwNade();
    const b = this.me.body, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    // the same button kicks somebody who is lying on the ground or cowering / crouching in front of you
    this.kickK = !!(this.peds && this.peds.downed(b.x, b.z, fx, fz));
    if (!this.kickK) for (const r of this.remotes.values()) { if (!r.has || this.ghost(r) || (r.flags & 8) || Date.now() - r.rxAt > 800) continue; const dx = r.x - b.x, dz = r.z - b.z, d = Math.hypot(dx, dz); if (d < 1.9 && d > 1e-3 && (dx * fx + dz * fz) / d > 0.3 && Math.abs(r.y - b.y) < 1.5 && (r.flags & (2 | 2097152))) { this.kickK = true; break; } }
    { const n = performance.now(); this.pcN = (n - (this.pcAt || 0) < 1800) ? (this.pcN || 0) + 1 : 1; this.pcAt = n; if (!this.weapon && !this.kickK) try { A.voice.punch(this.pcN); } catch { /* noop */ } }   // a shout for the 1st, 2nd and 3rd+ punch of a combo
    this.punchCd = this.kickK ? 0.7 : 0.72; this.punchT = 0.001; this.punchPending = true; A.sfx.swing(this.weapon === 'bat' && !this.kickK); return true;
  }
  updatePunch(dt, b) {
    if (this.punchCd > 0) this.punchCd -= dt;
    if (this.pickT > 0) this.pickT = Math.max(0, this.pickT - dt);   // v774: pick-up bend
    if (this.punchT > 0) {
      this.punchT += dt / (this.kickK ? 0.55 : this.weapon === 'bat' ? 0.85 : 0.62);
      if (b.stun > 0) { this.punchT = 0; this.punchPending = false; }
      else if (this.punchPending && this.punchT >= (this.kickK ? 0.48 : this.weapon === 'bat' ? 0.65 : 0.42)) { this.punchPending = false; this.punchHit(b); }
      if (this.punchT >= 1) this.punchT = 0;
    }
  }
  punchHit(b) {
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    if (this.kickK && this.peds) { const t = this.peds.downed(b.x, b.z, fx, fz); if (t) { this.evt({ k: 'ki', i: t.i, fx: +fx.toFixed(3), fz: +fz.toFixed(3) }); this.peds.kick(t, fx, fz, (p) => { this.earn(PAY.hit); this.crime('hit', p.x, p.z); A.sfx.bonk(); this.shake = Math.max(this.shake || 0, 0.25); this.particles.emit(p.x, 0.4, p.z, 12, { color: '#ffffff', speed: 3, up: 1.5, life: 0.3, size: 0.25 }); this.particles.emit(p.x, 0.4, p.z, 6, { color: '#ffd23f', speed: 4, up: 2, life: 0.3, size: 0.2 }); }); return; } }
    const BW = this.weapon === 'bat' ? WEAPONS.bat : null;
    if (this.wanted && this.meta.city) this.wanted.melee(b.x, b.z, fx, fz);
    if (this.copGhosts && this.multi) { const hs = this.copGhosts.near(b.x, b.z, 1.9, fx, fz); if (hs.length) this.hitGhostCop(hs[0], 1 / 1.2, true); }
    if (this.mission && this.mission.cs && this.mission.cs.active) { const kind = this.kickK ? 'kick' : this.weapon === 'bat' ? 'bat' : 'fist'; if (this.mission.cs.melee(b.x, b.z, fx, fz, kind === 'bat' ? 2.2 : 1.9, kind)) { A.sfx.bonk(); this.shake = Math.max(this.shake || 0, 0.2); } }
    if (this.mission && (this.mission.mission === 'zombie' || this.mission.mission === 'poli') && this.mission.zs && this.mission.zs.active) { const kind = this.kickK ? 'kick' : this.weapon === 'bat' ? 'bat' : 'fist'; if (this.mission.zs.melee(b.x, b.z, fx, fz, kind === 'bat' ? 2.2 : 1.9, kind)) { A.sfx.bonk(); this.shake = Math.max(this.shake || 0, 0.2); } }
    if (this.peds && this.peds.punch(b.x, b.z, fx, fz, (p, dead) => { this.earn(dead ? PAY.kill : PAY.hit); this.crime(dead ? 'kill' : 'hit', p.x, p.z); A.sfx.bonk(); this.shake = Math.max(this.shake || 0, 0.22); this.particles.emit(p.x, 1.2, p.z, 18, { color: '#ffffff', speed: 6, up: 2.5, life: 0.35, size: 0.3 }); this.particles.emit(p.x, 1.2, p.z, 6, { color: '#ffd23f', speed: 5, up: 3, life: 0.3, size: 0.2 }); }, BW ? BW.dmg : 1, BW ? BW.reach : 1.85)) { this.evt({ k: 'pu', x: +b.x.toFixed(2), z: +b.z.toFixed(2), fx: +fx.toFixed(3), fz: +fz.toFixed(3), dmg: BW ? BW.dmg : 1, reach: BW ? BW.reach : 1.85, i: this.peds.lastHit ? this.peds.lastHit.i : -1 }); return; }
    if (BW && this.batCar(b, fx, fz)) return;
    for (const r of this.remotes.values()) {
      if (!r.has || this.ghost(r) || (r.flags & 8) || Date.now() - r.rxAt > 800) continue;
      const dx = r.x - b.x, dz = r.z - b.z, dy = r.y - b.y, d = Math.hypot(dx, dz);
      if (d > 1.9 || Math.abs(dy) > 1.5 || d < 1e-3) continue;
      if ((dx * fx + dz * fz) / d < 0.3) continue;
      app.net.send({ t: 'bat', to: r.id, nx: +fx.toFixed(3), nz: +fz.toFixed(3), p: this.kickK ? 0.7 : 0.5, ax: +b.x.toFixed(1), az: +b.z.toFixed(1) });
      A.sfx.bonk(); this.particles.emit(r.x, r.y + 1.2, r.z, 10, { color: '#ffffff', speed: 4, up: 2, life: 0.3, size: 0.25 }); break;
    }
  }
  sendNet(o) { if (this.multi) app.net.send(o); }
  onShove(m) { // somebody is running into ME: move out of their way (a shield makes you immovable)
    const b = this.me.body; if (this.over || this.finished || this.levelTime < 0 || b.shield > 0) return;
    const p = clamp(+m.p || 0, 0, 12), nx = +m.nx, nz = +m.nz; if (!Number.isFinite(nx) || !Number.isFinite(nz)) return;
    b.x += nx * p * 0.05; b.z += nz * p * 0.05; b.vx += nx * p * 0.12; b.vz += nz * p * 0.12;
  }
  onBat(m) { // somebody hit ME
    const b = this.me.body; if (this.over || this.finished || this.levelTime < 0) return;
    const who = (this.players.find((p) => p.id === m.from) || {}).name || '';
    if (b.immune > 0 || b.stun > 0.2) return; // already flying / just recovered
    if (Number.isFinite(m.ax) && Number.isFinite(m.az) && Math.hypot(m.ax - b.x, m.az - b.z) > 7) return; // I had already run away from where they swung: no phantom hits
    b.hitCd = 0;
    if (b.shield > 0) { this.toast('SHIELD BLOCKED!'); A.sfx.pickup(); return; }
    if (m.p === 0.5) { if (knock(b, m.nx, m.nz, 9)) { b.vy = 3; b.stun = 0.45; this.crouch = false; A.sfx.bonk(); } return; }
    const big = m.p === 2;
    if (knock(b, m.nx, m.nz, big ? 22 : 15)) { b.vy = big ? 11 : 9; b.stun = big ? 2.0 : 1.6; this.bonked(big ? 'MEGA BONK!' : 'BONKED!', who, b); }
  }

  // ---- power-up boxes (personal pick-ups, respawn after 9 s)
  buildBoxes() {
    this.boxes = []; if (this.meta.city) return;
    const spots = [], row = (x0, z, y) => [-4, 0, 4].forEach((dx) => spots.push({ x: x0 + dx, y: y + 1.35, z }));
    row(0, -10, 0);
    let lastZ = 1e9;
    for (const c of this.world.checkpoints) { if (Math.abs(c.z - lastZ) < 12) continue; lastZ = c.z; row(c.x, c.z - 5, c.y); }
    if (!Race.boxAssets) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#ffe45e'); gr.addColorStop(1, '#ff8a1a'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#fff'; g.strokeStyle = '#7a3500'; g.lineWidth = 6; g.font = 'bold 92px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('?', 64, 70); g.fillText('?', 64, 70);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      Race.boxAssets = { geo: new THREE.BoxGeometry(0.95, 0.95, 0.95), mat: new THREE.MeshStandardMaterial({ map: tex, emissive: '#ff9a00', emissiveIntensity: 0.55, roughness: 0.35 }) };
    }
    for (const sp of spots) {
      const mesh = new THREE.Mesh(Race.boxAssets.geo, Race.boxAssets.mat); mesh.position.set(sp.x, sp.y, sp.z); mesh.castShadow = true; this.scene.add(mesh);
      this.boxes.push({ ...sp, mesh, respawn: 0 });
    }
  }
  findLeader() {
    if (this.players.length < 2 || this.levelTime < 4) return -1;
    let bestId = this.localId, best = this.finished ? 1e5 : -this.me.body.z;
    for (const r of this.remotes.values()) { if (!r.has) continue; const v = (r.flags & 8) ? 1e5 : -r.z; if (v > best + 0.5) { best = v; bestId = r.id; } }
    return bestId;
  }
  pickup(bx, force) {
    bx.respawn = 9; bx.mesh.visible = false; A.sfx.pickup();
    const pool = this.multi ? ['turbo', 'turbo', 'turbo', 'jump', 'jump', 'shield', 'shield', 'mega', 'mega', 'mega'] : ['turbo', 'jump', 'shield'];
    const k = force || pool[(Math.random() * pool.length) | 0], f = this.fx, b = this.me.body;
    if (k === 'turbo') { f.turbo = 5; this.toast('\uD83D\uDE80 TURBO!'); }
    else if (k === 'jump') { f.jump = 7; this.toast('\uD83E\uDD98 SUPER JUMP!'); }
    else if (k === 'shield') { f.shield = 8; this.toast('\uD83D\uDEE1\uFE0F SHIELD!'); }
    else { f.mega = 2; this.toast('\uD83C\uDFCF MEGA BAT x2!'); }
    this.particles.emit(b.x, b.y + 1, b.z, 26, { rainbow: true, speed: 4, up: 4, life: 0.7, size: 0.32 });
    return k;
  }
  updatePowerups(dt, b) {
    const t = performance.now() / 1000, f = this.fx;
    for (const bx of this.boxes) {
      if (bx.respawn > 0) { bx.respawn -= dt; if (bx.respawn <= 0) bx.mesh.visible = true; continue; }
      bx.mesh.rotation.y += dt * 2; bx.mesh.rotation.x = Math.sin(t * 1.5 + bx.x) * 0.25; bx.mesh.position.y = bx.y + Math.sin(t * 2.5 + bx.x) * 0.15;
      if (this.finished || this.over || this.levelTime < 0) continue;
      if (Math.abs(b.x - bx.x) < 1.3 && Math.abs(b.z - bx.z) < 1.3 && b.y < bx.y + 0.8 && b.y + P.H > bx.y - 0.5) this.pickup(bx);
    }
    for (const k of ['turbo', 'jump', 'shield']) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt);
    b.speedMul = (f.turbo > 0 ? 1.4 : 1) * 1; b.jumpMul = f.jump > 0 ? 1.3 : 1; b.shield = f.shield;
    if (f.turbo > 0 && Math.hypot(b.vx, b.vz) > 3 && Math.random() < 0.7) this.particles.emit(b.x, b.y + 0.3, b.z, 1, { color: '#5fc2ff', speed: 1, up: 0.5, life: 0.35, size: 0.35 });
    const sig = ['turbo', 'jump', 'shield'].map((k) => f[k] > 0 ? k + Math.ceil(f[k]) : '').join('|') + '|' + f.mega;
    if (sig !== this.fxSig) {
      this.fxSig = sig; const el = $('hud-fx'); if (!el) return; el.innerHTML = '';
      const add = (ic, txt) => { const d = document.createElement('div'); d.className = 'fx'; d.textContent = ic + ' ' + txt; el.appendChild(d); };
      if (f.turbo > 0) add('\uD83D\uDE80', Math.ceil(f.turbo) + 's'); if (f.jump > 0) add('\uD83E\uDD98', Math.ceil(f.jump) + 's');
      if (f.shield > 0) add('\uD83D\uDEE1\uFE0F', Math.ceil(f.shield) + 's'); if (f.mega > 0) add('\uD83C\uDFCF', 'x' + f.mega);
    }
  }

  onLocalFinish() {
    this.finished = true;
    this.finishTime = Math.max(0, this.levelTime);
    A.sfx.finish();
    const g = this.info.finishZ;
    this.particles.emit(0, this.info.finishY + 6, g, 120, { rainbow: true, speed: 9, up: 10, life: 1.8, size: 0.5, gravity: 7, spread: 10 });
    this.particles.emit(-9, this.info.finishY + 1, g, 40, { rainbow: true, speed: 4, up: 12, life: 1.4, size: 0.4, gravity: 8 });
    this.particles.emit(9, this.info.finishY + 1, g, 40, { rainbow: true, speed: 4, up: 12, life: 1.4, size: 0.4, gravity: 8 });
    if (!this.multi) this.endSingle(false);
    else this.toast('FINISHED!');
  }

  endSingle(timeUp) {
    if (this.over) return;
    this.over = true; this.winnerSelf = !timeUp;
    const total = -this.info.finishZ, prog = clamp(-this.me.body.z / total, 0, 1);
    let sub = '';
    if (!timeUp) {
      const t = this.finishTime, bt = best(this.level);
      if (!bt || t < bt) { localStorage.setItem('ph_best_' + this.level, String(t)); sub = bt ? 'NEW BEST TIME!' : 'First clear!'; } else sub = `Best: ${fmtT(bt)}`;
    }
    const rows = [{ place: 1, name: this.me.name, char: this.me.char, win: !timeUp, tm: timeUp ? `${Math.round(prog * 100)}% of the track` : fmtT(this.finishTime), self: true }];
    setTimeout(() => app.showResults({ title: timeUp ? "TIME'S UP!" : 'YOU DID IT!', sub: timeUp ? 'You ran out of time. Try again!' : sub, rows, single: true, win: !timeUp }), timeUp ? 300 : 1400);
    A.duckMusic(true); timeUp ? A.sfx.lose() : A.sfx.win();
  }

  // ---- multiplayer server events
  onFin(m) {
    this.finishedMap.set(m.id, m.place);
    const p = this.players.find((q) => q.id === m.id);
    if (m.id === this.localId) { this.toast(`${ord(m.place)} PLACE!`); }
    else { this.toast(`${p ? p.name : 'Player'} finished ${ord(m.place)}!`); A.sfx.checkpoint(); }
  }
  onEnd(m) {
    this.over = true;
    const mine = m.winnerId === this.localId;
    this.winnerSelf = mine;
    A.duckMusic(true); mine ? A.sfx.win() : A.sfx.lose();
    const rows = m.results.map((r) => ({ place: r.place, name: r.name, char: r.char, win: r.id === m.winnerId, self: r.id === this.localId, tm: r.finished ? fmtT(r.time) : `${Math.round(r.progress * 100)}% of the track` }));
    const w = m.results[0];
    setTimeout(() => app.showResults({ title: mine ? 'YOU WIN!' : `${w ? w.name : 'Nobody'} WINS!`, sub: m.reason === 'time' ? "Time's up - the nearest player to the finish gate wins!" : 'First to the finish gate wins!', rows, single: false, win: mine }), 900);
  }
  // The first time a model is drawn the browser compiles its shaders and uploads its geometry: that froze the screen for a moment whenever
  // another player (or a car with a driver) came close. Draw everything once, off screen, so it is all ready.
  warmUp() {
    const sc = this.scene, culled = [], vis = [];
    try {
      sc.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) { culled.push([o, o.frustumCulled]); o.frustumCulled = false; } });
      for (const c of this.cars) { const u = c.mesh.userData; if (u.full && u.baked && u.full !== u.baked) { vis.push([u.full, u.full.visible], [u.baked, u.baked.visible]); u.full.visible = true; u.baked.visible = false; } }
      for (const r of this.remotes.values()) { vis.push([r.model.group, r.model.group.visible]); r.model.group.visible = true; }
      if (IS_ANDROID && renderer.compileAsync) {   // v475: KHR_parallel_shader_compile: the phone's driver compiles the shaders on its own threads, the page keeps running (a blocking compile froze budget phones at 92%)
        const restore = () => { for (const [o, f] of culled) o.frustumCulled = f; for (const [o, v] of vis) o.visible = v; };
        return renderer.compileAsync(sc, this.camera).then(restore, restore);
      }
      renderer.compile(sc, this.camera);
      if (IS_ANDROID) throw new Error('android: skip full-scene warm render');   // v449: budget Android GPUs stall or lose the context on one huge draw of the whole island; shaders are compiled, textures upload as they come into view
      const rt = new THREE.WebGLRenderTarget(4, 4);
      try { renderer.setRenderTarget(rt); renderer.render(sc, this.camera); } finally { renderer.setRenderTarget(null); rt.dispose(); }
    } catch (e) { if (!IS_ANDROID) console.warn('warm-up skipped', e); }
    for (const [o, f] of culled) o.frustumCulled = f;
    for (const [o, v] of vis) o.visible = v;
  }
  addRemote(p) { if (this.remotes.has(p.id)) return; this.players.push(p); this.remotes.set(p.id, new Remote(p, this.scene)); setTimeout(() => { if (race === this) this.warmUp(); }, 300); this.buildProgress(); this.toast(p.name + ' joined the race!'); }
  removeRemote(id) { if (this.copGhosts) this.copGhosts.remove(id); const r = this.remotes.get(id); if (r) { if (r.vcar) { this.scene.remove(r.vcar.mesh); r.vcar = null; } r.dispose(this.scene); this.remotes.delete(id); const d = this.dots.get(id); if (d) d.remove(); } }

  // ---- visuals
  tagScale(tag, pos, k) {
    if (!tag) return;
    const d = pos.distanceTo(this.camera.position);
    const s = clamp(d * 0.07, 1.0, 5.2) * k;
    tag.scale.set(2.8 * s, 0.7 * s, 1);
    tag.visible = d < 260;
  }
  updateCamera(dt) {
    { const shot = this.mission && this.mission.camShot(dt);   // a scripted cut-scene shot (the thief robbing the bank)
      if (shot) { this.camera.fov = lerp(this.camera.fov, shot.fov || 60, Math.min(1, dt * 4)); this.camera.updateProjectionMatrix(); this.camera.position.set(shot.px, shot.py, shot.pz); this.camTarget.set(shot.lx, shot.ly, shot.lz); this.camera.lookAt(shot.lx, shot.ly, shot.lz); this.camInit = false; return; } }
    let b = this.me.body; const spec = (this.mission && this.mission.specTarget()) || (this.mission && this.mission.cs && this.mission.cs.spec ? this.mission.cs.specCam() : null);   // v418: a dead team player watches a teammate   // spectating a mission runner: the camera rides behind them
    if (spec) b = { x: spec.x, y: spec.y, z: spec.z, vx: spec.vx || 0, vz: spec.vz || 0, yaw: spec.yaw };
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const speed = Math.hypot(b.vx, b.vz);
    { const cs9 = this.mission && this.mission.cs, noSc = !!(cs9 && cs9.on && cs9.count('sscope') <= 0);   // v238 Jang: the Kar98 only zooms when you carry a TELESCOPE (without one: open iron sights)
      if (noSc && this.weapon === 'sniper' && this.aiming && !(this._nsT > performance.now())) { this._nsT = performance.now() + 4000; this.toast && this.toast('NO SCOPE - find a TELESCOPE (blue item) and the Kar98 uses it by itself'); }
      const rsc = !!(this.jang && RSCOPE.has(this.weapon) && !(this.scopeOff && this.scopeOff[this.weapon])), acogW = !!(this.jang && ADS_KIND[this.weapon] && this.aiming && !this.telescope && !(this.reloadT > 0));   /* v564: EVERY gun except the sniper aims through the PUBG hand + gun + sight picture (js/ads.js) */ const adsK = acogW ? (RSCOPE.has(this.weapon) && !rsc ? 'iron' : ADS_KIND[this.weapon]) : (this._adsK || '');   // v481: AK-47 / AK-49 / M4 with the scope on: AIM looks through it
      /* v568: the on-screen SCOPE ON/OFF chip is gone (key N still switches the sight) */
      const want = !!(((this.weapon === 'sniper' && this.aiming && !noSc && !(this.reloadT > 0)) || (this.telescope && this.weapon !== 'sniper') || acogW) && !this.drive && !this.over && !(this.mission && this.mission.freeze));   // !! matters: classList.toggle(x, undefined) FLIPS the class every frame - that was the flashing
      if (want === !!this.scoped) this._scW = 0; else this._scW = (this._scW || 0) + dt;   // v173: a scope change must hold for 0.6 s before it shows, so nothing can make the view flash on and off
      const scoped = this._scW >= 0.1 || (want === !!this.scoped) ? want : !!this.scoped; if (scoped && !this.scoped) this.scopeLvl = this.mission && this.mission.mission === 'snipe' && this.mission.phase === 'run' ? 1 : this.telescope ? 1 : 0; this.scoped = scoped; this.acog = scoped && (want === scoped ? acogW : !!this.acog);   /* v562: while the scope change is being held (0.1 s) the OLD scope kind stays: releasing right-click with an AK used to show the SNIPER scope for a moment (acog dropped at once, 'scoped' only later) */   // sniper scope: dark rim and crosshair; every time you raise the rifle it starts WIDE (level 0) and you zoom in yourself (wheel, + - buttons, pinch)
      if (scoped && (this.scopeLvl || 0) > this.scopeMax()) this.scopeLvl = this.scopeMax(); this.camera.fov = lerp(this.camera.fov, scoped ? Math.max(this._airSc ? 34 : 0, this.acog ? this.adsFov(this.weapon) : SCOPE_FOV[this.scopeLvl || 0]) : (NO_TEXT && !this.drive ? 54 + clamp(speed - 4, 0, 6) * 0.8 : 62) + (NO_TEXT && !this.drive ? 0 : clamp(speed - 10, 0, 12) * 0.9), Math.min(1, dt * (scoped ? 18 : 12)));
      if (document.body.classList.contains('scoped') !== scoped) document.body.classList.toggle('scoped', scoped); if (document.body.classList.contains('acog') !== !!this.acog) document.body.classList.toggle('acog', !!this.acog);
      { this._adsK = adsK; let ad = this._adsEl || (this._adsEl = document.getElementById('ads')); if (!ad) { ad = this._adsEl = document.createElement('div'); ad.id = 'ads'; ad.innerHTML = ADS_HTML; const sc0 = document.getElementById('scope'); if (sc0 && sc0.parentNode) sc0.parentNode.insertBefore(ad, sc0.nextSibling); else document.body.appendChild(ad); } if (ad.dataset.k !== (adsK || '')) ad.dataset.k = adsK || ''; const on = !!this.acog && !!adsK; if (document.body.classList.contains('ads') !== on) document.body.classList.toggle('ads', on); const fk = FPV_ON && !IS_LITE && on && this.jang && !this.telescope && FPV[this.weapon] && (adsK === 'iron' || this.weapon === 'shotgun' || this.weapon === 'pistol') ? this.weapon : ''; if (fk && this.me && this.me.model) { this.me.model.group.visible = false; this._fpvHid = true; }   /* v794: my own soldier + gun are not drawn while the 3D gun is (they would double it) */ if (!fk && this._fpvHid) { this._fpvHid = false; if (this.me && this.me.model) this.me.model.group.visible = true; }
      if (fk !== (this.fpvK || '')) { this.fpvK = fk; document.body.classList.toggle('fpv', !!fk); if (fk) { if (!this._fpv) this._fpv = new FpvView(); this._fpv.set(fk); let d = document.getElementById('fpv-dot'); if (!d) { d = document.createElement('div'); d.id = 'fpv-dot'; document.body.appendChild(d); } } } }   /* v564: the hand + gun + sight picture;  v794: without a scope the real 3D gun is drawn instead (js/fpv.js) */
      { const bn = scoped && !!this.telescope && this.weapon !== 'sniper'; if (document.body.classList.contains('binoc') !== bn) document.body.classList.toggle('binoc', bn); } this.camera.updateProjectionMatrix(); }
    let dist = this.camDist; if (this.camPitch < 0 && !this.drive) dist *= Math.max(0.35, 1 + this.camPitch * 0.85);
    { const cs = this.mission && this.mission.cs; if (cs && cs.on && !cs.dropping && !this.drive) {   // v211: inside a tower's stair shaft the camera comes close behind the player (it would sit in the wall otherwise)
        const b0 = this.me.body, Lm = cmbLayout(); let tw = false;
        let twT = null; for (const t of Lm.towers) if (Math.abs(b0.x - CMB.x - t.x) < TW.O && Math.abs(b0.z - CMB.z - t.z) < TW.O && b0.y < t.py - 0.4 && b0.y > t.gy - 0.5) { tw = true; twT = t; break; }
        this.twK = (this.twK || 0) + ((tw ? 1 : 0) - (this.twK || 0)) * Math.min(1, dt * 6);
        // v214 corridor assist (like Uncharted / Tomb Raider stair cams): while you climb and are not touching the look control, the camera swings round behind you, along the stairs
        { const yw = this.camYaw, moved = Math.abs(Math.atan2(Math.sin(yw - (this._twYaw === undefined ? yw : this._twYaw)), Math.cos(yw - (this._twYaw === undefined ? yw : this._twYaw)))) > 0.003; this._twIdle = moved ? 0 : (this._twIdle || 0) + dt;
          const mv = Math.hypot(b0.vx, b0.vz) > 0.8 || Math.hypot(touch.x, touch.y) > 0.25 || keys.has('KeyW') || keys.has('ArrowUp');
          /* v302: the camera now TURNS WITH THE SPIRAL: every metre you walk round the tower the view turns by exactly the angle you walked round it, whatever you do with the mouse / look stick (your own look offset stays), so you never fight the curve; the idle re-centre below only trims the leftover */
          { if (false && tw && twT && this.twK > 0.5) { const ph1 = Math.atan2(b0.x - CMB.x - twT.x, b0.z - CMB.z - twT.z); if (this._twPh !== undefined && this._twPhT === twT) { const dp = Math.atan2(Math.sin(ph1 - this._twPh), Math.cos(ph1 - this._twPh)); if (Math.abs(dp) < 0.5) this.camYaw += dp; } this._twPh = ph1; this._twPhT = twT; } else { this._twPh = undefined; this._twPhT = null; } }
          if (false && tw && twT && this._twIdle > 0.2 && mv && this.twK > 0.5) { const rx = b0.x - CMB.x - twT.x, rz = b0.z - CMB.z - twT.z, ph = Math.atan2(rx, rz);
            const dx = Math.cos(ph), dz = -Math.sin(ph);   // v222 round tower: the way the spiral climbs is the tangent of the circle (south side goes east, east side goes north...)
            const sv = b0.vx * dx + b0.vz * dz; if (Math.abs(sv) > 0.8) this._twDir = sv > 0 ? 1 : -1; const dr = this._twDir || 1, want = Math.atan2(-dx * dr, -dz * dr), df = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw)); this.camYaw += df * (1 - Math.exp(-9 * dt)); this.camPitch += ((dr > 0 ? 0.22 : 0.32) - this.camPitch) * (1 - Math.exp(-3 * dt)); }   /* v470: going DOWN the tower the camera now sits behind you looking down the spiral (it stayed looking UP the stairs = you saw the front of your character) */   /* v300: the camera now STAYS on the stairs (it lagged ~30 degrees behind the curve and you faced the outer wall): it locks to the spiral at once and only lets go while you turn it yourself */
          /* v298 PUBG-like stair camera in villas, houses and clinics: while you walk UP (or down) a flight and are not touching the look control, the camera turns by itself to look along the stairs, so you do not have to keep swinging it. Touch / move the camera and it is yours again. */
          { let su = this._stU; this._stN = (this._stN || 0) - dt;
            if (false && !tw && !this.scoped && !this.aiming && !this.drive) { try { const x = b0.x - CMB.x, z = b0.z - CMB.z, a = Lm.bucket.get(Math.floor(x / Lm.B) * 4099 + Math.floor(z / Lm.B)); let cur = null;
              if (a) for (const s of a) if (s.k === 'step' && x > s.x0 - 0.05 && x < s.x1 + 0.05 && z > s.z0 - 0.05 && z < s.z1 + 0.05 && Math.abs(b0.y - s.y1) < 0.45 && (!cur || s.y1 > cur.y1)) cur = s;
              if (cur) { let nb = null, nd = 9; for (const s of a) if (s.k === 'step' && s.y1 > cur.y1 + 0.04 && s.y1 < cur.y1 + 0.7) { const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, d = Math.hypot(cx - x, cz - z); if (d < nd) { nd = d; nb = [cx - x, cz - z]; } }
                if (nb && nd < 2) { const l = Math.hypot(nb[0], nb[1]) || 1; su = this._stU = [nb[0] / l, nb[1] / l]; this._stN = 0.5; } } } catch (e) { /* noop */ } }
            /* v346: ONE gentle turn when you step on the first stair going UP: the camera swings (about 0.8 s) to look up the flight, like standing at its foot facing it; it is yours again the moment you touch the look control, and it never fights you on the way up */
            if (!tw && !this.scoped && !this.aiming && !this.drive) { try { const x = b0.x - CMB.x, z = b0.z - CMB.z, a = Lm.bucket.get(Math.floor(x / Lm.B) * 4099 + Math.floor(z / Lm.B)); let cur = null;
              if (a) for (const s of a) if (s.k === 'step' && x > s.x0 - 0.05 && x < s.x1 + 0.05 && z > s.z0 - 0.05 && z < s.z1 + 0.05 && Math.abs(b0.y - s.y1) < 0.45 && (!cur || s.y1 > cur.y1)) cur = s;
              const was = this._onSt; this._onSt = !!cur; const sp0 = Math.hypot(b0.vx, b0.vz);
              if (cur && !was && sp0 > 0.5) { let nb = null, nd = 9; for (const s of a) if (s.k === 'step' && s.y1 > cur.y1 + 0.04 && s.y1 < cur.y1 + 0.7) { const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, d = Math.hypot(cx - x, cz - z); if (d < nd) { nd = d; nb = [cx - x, cz - z]; } }
                if (nb && nd < 2.2) { const l = Math.hypot(nb[0], nb[1]) || 1, ux = nb[0] / l, uz = nb[1] / l; if ((b0.vx * ux + b0.vz * uz) / sp0 > 0.5) this._stShot = { t: 0.85, want: Math.atan2(-ux, -uz) }; } } } catch (e) { /* noop */ } } else this._onSt = false;
            if (this._stShot) { this._stShot.t -= dt; if (this._stShot.t <= 0 || moved || this.scoped || this.aiming) this._stShot = null; else { const df = Math.atan2(Math.sin(this._stShot.want - this.camYaw), Math.cos(this._stShot.want - this.camYaw)); this.camYaw += df * (1 - Math.exp(-5 * dt)); this.camPitch += (0.2 - this.camPitch) * (1 - Math.exp(-3 * dt)); } }
            const spd = Math.hypot(b0.vx, b0.vz);
            if (su && this._stN > 0 && spd > 0.8 && this._twIdle > 0.35 && !this.scoped && !this.aiming) { const c = (b0.vx * su[0] + b0.vz * su[1]) / spd, dir = c > 0.5 ? 1 : c < -0.5 ? -1 : 0;
              if (dir) { const want = Math.atan2(-su[0] * dir, -su[1] * dir), df = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw)); this.camYaw += df * (1 - Math.exp(-3.2 * dt)); this.camPitch += ((dir > 0 ? 0.2 : 0.3) - this.camPitch) * (1 - Math.exp(-2.2 * dt)); } } }
          this._twYaw = this.camYaw; } if (this.twK > 0.01) dist = dist * (1 - this.twK) + Math.min(dist, 1.5) * this.twK; } }   // looking up: the camera swings in close under the player, like PUBG
    { const cs = this.mission && this.mission.cs, dr = cs && cs.dropping && cs.drop;   // the drop: inside the plane, then a camera high behind the player looking DOWN at the island
      if (dr) { const ph = dr.ph, dvv = dr.dvv || 0; dist = ph === 'plane' ? 2.7 : ph === 'fall' ? (dvv > 0 ? 5.2 : 6.5) : (dvv > 0 ? 8 : dvv < 0 ? 9.2 : 8.8); const tp = ph === 'plane' ? 0.16 : ph === 'fall' ? (dvv > 0 ? 1.4 : dvv < 0 ? 0.7 : 0.95) : (dvv > 0 ? 1.18 : dvv < 0 ? 0.82 : 0.98);   /* v731 PUBG parafoil camera: high behind the wing, looking steeply DOWN (56 deg gliding, 68 deg diving) so the ground and the buildings below fill the screen and the wing is a see-through canopy at the top */   /* v630: free fall: no Shift = the view slopes down; Shift / sprint = the soldier faces the ground and the camera looks almost straight down at the soil just below him; under the parafoil Shift = DIVE (a little steeper) */ if (!(this.scoped && ph !== 'plane')) this.camPitch += (tp - this.camPitch) * (1 - Math.exp(-(ph === 'plane' ? 4 : 2.2) * dt)); } }   /* v586: scoped in the air you look wherever you aim - the camera no longer pulls the view back down */
    const airSc = !!(this.scoped && this.mission && this.mission.cs && this.mission.cs.dropping && this.mission.cs.drop && this.mission.cs.drop.ph !== 'plane'); this._airSc = airSc;   /* v586 PUBG: scoped on the parafoil / parachute = the same first-person eye view as on the ground (own soldier + canopy hidden, teammates unaffected) */
    const fpScope = !!(this.scoped && !this.drive && !this.over && !spec && (airSc || !(this.mission && this.mission.cs && this.mission.cs.dropping)));   // v307 PUBG: looking through a scope you are INSIDE the character's head (first person, body hidden), not watching him from behind
    if (fpScope) dist = 0.05;
    const inHome = this.meta.city && homeZone(b.x, b.z, 0.2);
    if (inHome && !this.drive) dist = Math.min(dist, 2.9);
    if (spec) { this.lookT -= dt; dist = spec.ph === 2 || spec.ph === 3 ? 13 : spec.jet ? 12 : 10.5;   /* v642: the spectator camera swings in behind HIM (a bit faster than before) and eases back 1.6 s after you let go of the look control, so you can still look around */
      if (this.lookT <= 0) { this.camYaw = lerpAngle(this.camYaw, spec.yaw + Math.PI, 1 - Math.exp(-5 * dt)); this.camPitch += ((spec.ph === 2 ? 0.5 : 0.28) - this.camPitch) * (1 - Math.exp(-2.5 * dt)); } }
    else if (this.drive) {
      const st = this.drive.st; this.lookT -= dt; dist = (9.2 + Math.min(4, Math.abs(st.speed) * 0.12)) * (IS_TOUCH ? 0.7 : 1);   // phones: chase camera a bit closer
      if (this.jang) { const hl = st.hl || 2.2, bike = !!(this.drive.mesh && this.drive.mesh.userData.bike); dist = clamp((bike ? 4.6 : 5.4) + hl * 1.3 + Math.min(1.8, Math.abs(st.speed) * 0.05), 6, 13) * (IS_TOUCH ? 0.92 : 1);   /* v731 PUBG vehicle camera (Jang only, GTA keeps its own): behind the vehicle, which stays low in the screen; v732: about 35% FARTHER than v731 (user: the vehicle should sit a bit farther from the screen than in the PUBG pictures): bike ~6.6 m, jeep ~8.5 m, bus ~12 m; the length of the vehicle sets the distance */
        const dy0 = this._drvYaw === undefined ? st.yaw : this._drvYaw; this._drvYaw = st.yaw; if (this.lookT > 0) this.camYaw += Math.atan2(Math.sin(st.yaw - dy0), Math.cos(st.yaw - dy0)); }   /* v731: while you look around the camera ORBITS WITH the vehicle (it keeps the angle you chose while the car turns), it used to stay fixed in the world */
      if (this.paxMode) { let pl = this.paxLbl; if (!pl) { pl = this.paxLbl = document.createElement('div'); pl.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:7;padding:4px 12px;border-radius:14px;background:rgba(0,0,0,.55);color:#fff;font:800 12px system-ui,sans-serif;letter-spacing:.8px;pointer-events:none'; document.body.appendChild(pl); } const tx = this.lookT > 0 ? 'LOOKING AROUND  -  release to return to DRIVER VIEW' : 'DRIVER VIEW  -  drag to look around  -  FIRE to shoot'; if (pl.textContent !== tx) pl.textContent = tx; pl.style.display = 'block'; }   // v281: the passenger always sees which camera he is on
      if (this.lookT <= 0) { this.camYaw = lerpAngle(this.camYaw, st.yaw + Math.PI, 1 - Math.exp(-(this.jang ? 2.4 : 3.2) * dt)); /* v247: a passenger's camera always follows the driver's heading until he gets out */ this.camPitch += ((this.jang ? 0.2 : 0.28) - this.camPitch) * (1 - Math.exp(-2 * dt)); }
    }
    // GTA-style over-the-shoulder framing on foot: close behind, camera nudged to the right so the player sits left of centre
    const hk8 = Math.max(0, Math.min(1, (this.camPitch - 1.1) / 0.3)), shK = 1 - 0.85 * hk8 * hk8 * (3 - 2 * hk8);   /* v596 PUBG: looking steeply down the crosshair slides over the character's head */
    this.shoulder += ((NO_TEXT && !this.drive && !spec && !fpScope ? (this.twK > 0.3 ? 0.55 : 0.62) * shK * (this.twK < 0.3 && (this.leanWant || 0) < 0 && !this.prone ? -1 : 1) : 0) - this.shoulder) * Math.min(1, dt * 5);   // v214: in a tower shaft the camera sits dead behind the player (no side offset: it pushed the camera into the wall)
    { const ok = !this.drive && !this.over && !this.prone && !(this.mission && this.mission.cs && this.mission.cs.dropping);   // v228 peek: the lean is part of the pivot (before smoothing and wall checks), it used to be added to the camera AFTER them every frame = shaking
      const tg = ok ? (this.leanWant || 0) : 0; this.leanV = (this.leanV || 0) + (tg - (this.leanV || 0)) * Math.min(1, dt * 12); if (Math.abs(this.leanV) < 0.002 && !tg) this.leanV = 0; }
    let lo = (this.leanV || 0) * 0.42,   /* v352: the same camera lean both sides (was 0.6 / 0.75) */   /* v347 PUBG: peeking LEFT swaps the camera to the LEFT shoulder (the shoulder line above) and leans it 0.6 m further out: left and right peeks now clear cover equally; the crosshair stays in the screen centre */  tx = b.x + Math.cos(this.camYaw) * (this.shoulder + lo), ty = b.y + (this.drive && this.jang ? 1.3 : this.drive || spec ? 1.1 : this.prone ? 0.85 : this.crouch && NO_TEXT ? 1.15 : (NO_TEXT ? 1.5 : 1.35)), tz = b.z - Math.sin(this.camYaw) * (this.shoulder + lo);
    /* v305 PUBG camera vs thin walls: the over-the-shoulder pivot (0.6 m to the side) could lie on the OTHER side of a wall / broken wall from the player, so the camera looked at the inside of the room. The pivot now stops at any wall between the body and it. */
    { const cs8 = this.mission && this.mission.cs; if (cs8 && cs8.on && !cs8.dropping && !this.drive && !spec && (tx !== b.x || tz !== b.z)) { const L8 = cmbLayout(), ax = b.x - CMB.x, az = b.z - CMB.z, ex = tx - b.x, ez = tz - b.z, yy = ty - 0.2; let tm = 1;
        for (const kk of [0.5, 1]) { const px = ax + ex * kk, pz = az + ez * kk, a8 = L8.bucket.get(Math.floor(px / L8.B) * 4099 + Math.floor(pz / L8.B)); if (!a8) continue;
          for (const q of a8) { if (!CAMK.has(q.k) && !(q.k === 'prop' && q.y1 - q.y0 > 1.2)) continue; if (yy < q.y0 - 0.1 || yy > q.y1 + 0.1) continue;
            const M = 0.3; let t0 = 0, t1 = tm, hit = true;
            for (const [o, d, lo, hi] of [[ax, ex, q.x0 - M, q.x1 + M], [az, ez, q.z0 - M, q.z1 + M]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { hit = false; break; } continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) { const w2 = u; u = v; v = w2; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { hit = false; break; } }
            if (hit && t0 > 0 && t0 < tm) tm = t0; } }
        if (tm < 1) { const k = Math.max(0, tm - 0.06); tx = b.x + ex * k; tz = b.z + ez * k; } } }
    /* v579 ROOT CAUSE of 'close to a wall, turn the camera and you see inside the room': the pass above only stops the shoulder pivot when the BODY starts OUTSIDE the wall's 0.3 m fat box. A player standing against the wall (inside the fat box) got no limit at all, so turning the camera swung the 0.62 m shoulder pivot INTO or THROUGH the wall and the camera looked from inside the room / the wall box. Now: the pivot may never be inside a wall's 0.2 m fat box and never cross the wall itself (largest safe fraction by bisection; the body itself always stays valid). Fighting camera angles are untouched whenever no wall is within 0.8 m. */
    { const cs8 = this.mission && this.mission.cs; if (cs8 && cs8.on && !cs8.dropping && !this.drive && !spec && (tx !== b.x || tz !== b.z)) { const L8 = cmbLayout(), ax = b.x - CMB.x, az = b.z - CMB.z, ex = tx - b.x, ez = tz - b.z, yy = ty - 0.2, Bk = L8.B, cand = [], seen = new Set();
        for (const kk of [0, 0.34, 0.67, 1]) { const px = ax + ex * kk, pz = az + ez * kk; for (let i = Math.floor(px / Bk) - 1; i <= Math.floor(px / Bk) + 1; i++) for (let j = Math.floor(pz / Bk) - 1; j <= Math.floor(pz / Bk) + 1; j++) { const key = i * 4099 + j; if (seen.has(key)) continue; seen.add(key); const a8 = L8.bucket.get(key); if (!a8) continue; for (const q of a8) if ((CAMK.has(q.k) || (q.k === 'prop' && q.y1 - q.y0 > 1.2)) && !(yy < q.y0 - 0.1 || yy > q.y1 + 0.1) && Math.min(Math.abs(q.x0 - px), Math.abs(q.x1 - px)) < 2.5 + (q.x1 - q.x0) && Math.min(Math.abs(q.z0 - pz), Math.abs(q.z1 - pz)) < 2.5 + (q.z1 - q.z0)) cand.push(q); } }
        if (cand.length) {
          const dist = (q, x, z) => Math.max(q.x0 - x, x - q.x1, q.z0 - z, z - q.z1), okAt = (k) => { const px = ax + ex * k, pz = az + ez * k; for (const q of cand) { if (dist(q, px, pz) < Math.min(0.2, dist(q, ax, az)) - 0.001) return false; }   /* the pivot keeps 0.2 m off a wall (or as far as the body itself is) */
            for (const q of cand) { let t0 = 0, t1 = k, hit = true; for (const [o, d, lo, hi] of [[ax, ex, q.x0 - 0.04, q.x1 + 0.04], [az, ez, q.z0 - 0.04, q.z1 + 0.04]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { hit = false; break; } continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) { const w2 = u; u = v; v = w2; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { hit = false; break; } } if (hit && t0 > 0.001) return false; }
            return true; };
          if (!okAt(1)) { let lo = 0, hi = 1; for (let it = 0; it < 12; it++) { const mid = (lo + hi) / 2; if (okAt(mid)) lo = mid; else hi = mid; } tx = b.x + ex * lo; tz = b.z + ez * lo; this._pivNet = (this._pivNet || 0) + 1; } } } }
    /* v517: on a roof / high floor, looking steeply DOWN leans the camera pivot forward over the edge (up to 2.6 m), so you can see the people at the foot of your own building (the camera used to sit behind you, over the roof, and the building hid them) */
    { let wa = false; const cs7 = this.mission && this.mission.cs; if (this.jang && cs7 && cs7.on && !cs7.dropping && !this.drive && !spec && this.me && this.me.body.grounded && !this.ladR && !(this.twK > 0.3) && this.camPitch > 0.8) { try { const L7 = cmbLayout(), b7 = this.me.body, f7x = -Math.sin(this.camYaw), f7z = -Math.cos(this.camYaw); for (const d7 of [0.9, 1.7, 2.6]) if (cmbHitsSolid(L7, b7.x + f7x * d7 - CMB.x, b7.z + f7z * d7 - CMB.z, 0.25, b7.y)) { wa = true; break; } } catch (e) { /* noop */ } } this._wallAh = wa; }   /* v596: a wall / ledge / crate 1-3 m in front of the crosshair direction = the extra look-down is allowed */
    if (this.jang && this.camPitch > 1.0) { const pm7 = this.pmax(); if (this.camPitch > pm7) this.camPitch = Math.max(pm7, this.camPitch - Math.max(0.04, (this.camPitch - pm7) * 0.5) * Math.min(1, dt * 12)); }   /* v596: walking away from the wall eases the view back up instead of snapping */
    if (this.meta.city && !this.drive && !spec && this.camPitch > (this.scoped ? 0.12 : 0.4) && this.world.terrain && !this.inCover()) { const b9 = this.me.body, el = b9.y - this.world.terrain(b9.x, b9.z), eF = -Math.sin(this.camYaw), eZ = -Math.cos(this.camYaw), eA = b9.y - Math.min(this.world.terrain(b9.x + eF * 1.5, b9.z + eZ * 1.5), this.world.terrain(b9.x + eF * 3, b9.z + eZ * 3)), ek = Math.max(Math.max(0, Math.min(1, (el - 3) / 4)), Math.max(0, Math.min(1, (eA - 0.7) / 2))),   /* v546: PUBG edge look - standing at the lip of a hill / bank (the ground FALLS AWAY in front: eA m lower 1.5-3 m ahead) and looking down, the view leans out over the edge too (it only did it on roofs / towers) so you can see all the way down the slope */ pk = this.scoped ? Math.max(0, Math.min(1, (this.camPitch - 0.12) / 0.3)) : Math.max(0, Math.min(1, (this.camPitch - 0.4) / 0.5)); this._edgeK = (this._edgeK || 0) + (ek * pk - (this._edgeK || 0)) * Math.min(1, dt * 6); if (this._edgeK > 0.01) { const hk7 = Math.max(0, Math.min(1, (this.camPitch - 1.1) / 0.3)), lk = (this.scoped ? 1.6 : 2.2) * this._edgeK * (1 - 0.85 * hk7 * hk7 * (3 - 2 * hk7));   /* v596: the steeper you look down the less the view leans out, so the crosshair comes back to the wall's foot */ tx -= Math.sin(this.camYaw) * lk; tz -= Math.cos(this.camYaw) * lk; } } else this._edgeK = 0;   /* v521: also while SCOPED (the scope only saw the wall of your own tower), and the look-down limit is now ~57 deg like PUBG (was nearly straight down) */
    if (!this.camInit) { this.camTarget.set(tx, ty, tz); this.camInit = true; }
    const inPlane = (() => { const cs0 = this.mission && this.mission.cs; return !!(cs0 && cs0.dropping && cs0.drop && cs0.drop.ph === 'plane'); })();   if (this._plSh !== inPlane) { this._plSh = inPlane; renderer.shadowMap.autoUpdate = !inPlane; if (!inPlane) renderer.shadowMap.needsUpdate = true; }   /* v545: inside the plane the shadow map is not re-drawn every frame (the whole island's shadows were rendered for nothing: DC ~900, 11 fps = the stutter in the plane); it switches back on at the jump */   // v222: inside the plane (34 m/s) the camera pivot is welded to the player: a smoothed pivot lagged by a metre or so and the lag changed with every frame time = the shaking
    const f = inPlane ? 1 : 1 - Math.exp(-(this.drive ? (this.jang ? 70 : 14) : spec ? 30 : 40) * dt);   /* v731 Jang: the vehicle stays in the same place of the screen (a lagging pivot let it slide away at speed) */   // on foot the pivot follows rigidly (PUBG): a lagging pivot made the character drift across the screen while you turned
    this.camTarget.x += (tx - this.camTarget.x) * f; this.camTarget.z += (tz - this.camTarget.z) * f;
    this.camTarget.y += (ty - this.camTarget.y) * (inPlane ? 1 : 1 - Math.exp(-(this.twK > 0.3 || this._onSt ? 22 : spec ? 14 : 7) * dt));   /* v356: also on ordinary stairs the pivot keeps up with the climb */   // on the stairs the pivot keeps up with the climb (a lagging pivot put the camera into the steps)
    this.camera.position.set(this.camTarget.x + Math.sin(this.camYaw) * cp * dist, this.camTarget.y + sp * dist + (fpScope ? 0 : 0.4), this.camTarget.z + Math.cos(this.camYaw) * cp * dist);
    { const cs = this.mission && this.mission.cs, dr = cs && cs.dropping && cs.drop;   // inside the plane the camera stays INSIDE the fuselage tube (radius 2, in the cabin's OWN frame - it is turned 53 degrees against the plane group)
      const w = dr && dr.ph === 'plane' && cs.plane && cs.plane.children[0]; if (w && w.userData.cabin) { w.updateMatrixWorld(true); const c = this.camera.position, L = w.worldToLocal(c.clone()), ly = L.y - 0.57, r = Math.hypot(L.x, ly), k = r > 1.6 ? 1.6 / r : 1; L.x = clamp(L.x * k, -1.2, 1.2); L.y = 0.57 + Math.min(1.3, ly * k); L.z = clamp(L.z, -7.3, 6.0); c.copy(w.localToWorld(L)); } }   // keep the camera in the aisle, below the ceiling lights
    if (inHome) this.camera.position.y = Math.min(this.camera.position.y, 3.25);   // stay under the ceiling
    if (this.meta.city) { // the camera can never go inside a building or under the ground: pull it in along the line to the player
      const cam = this.camera.position, T = this.world.terrain, ox = this.camTarget.x, oy = this.camTarget.y, oz = this.camTarget.z;
      const dx = cam.x - ox, dy = cam.y - oy, dz = cam.z - oz; let tmax = 1;
      for (const q of this.info.track.boxes || []) {
        if (oy > q.h + 1 && cam.y > q.h + 1) continue;
        for (const MM of [0.45, 0.06]) {   // v228: a player standing in a doorway starts INSIDE the fat box (the wall + 0.45 m margin): the camera was then never pulled in and ended up behind the wall. Use a thin box in that case; inside even that = first-person
          let t0 = 0, t1 = tmax, hit = true;
          for (const [o, d, lo, hi] of [[ox, dx, q.x0 - MM, q.x1 + MM], [oz, dz, q.z0 - MM, q.z1 + MM], [oy, dy, -5, q.h + MM]]) {
            if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { hit = false; break; } continue; }
            let a = (lo - o) / d, b = (hi - o) / d; if (a > b) { const t = a; a = b; b = t; }
            t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { hit = false; break; }
          }
          if (!hit) break;
          if (t0 > 0) { if (t0 < tmax) tmax = t0; break; }
          if (MM < 0.1) tmax = Math.min(tmax, 0.08);
        }
      }
      { const cs = this.mission && this.mission.cs; if (cs && cs.on && !cs.dropping) {   // the match: the camera never goes through a wall, floor or roof (it swings in behind the player instead)
        const L = cmbLayout(), lx = ox - CMB.x, lz = oz - CMB.z, Bk = L.B, seen = new Set(), n = Math.ceil(Math.hypot(dx, dz) / 4) + 1, M = 0.42;
        for (let k = 0; k <= n; k++) { const px = lx + dx * k / n, pz = lz + dz * k / n, ci = Math.floor(px / Bk), cj = Math.floor(pz / Bk);
          for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const key = i * 4099 + j; if (seen.has(key)) continue; seen.add(key); const a0 = L.bucket.get(key), a1 = L.cbucket && L.cbucket.get(key); if (!a0 && !a1) continue; const a = a0 && a1 ? a0.concat(a1) : a0 || a1;
            for (const s of a) { if (!(CAMK.has(s.k) || (s.k === 'step' && this.twK > 0.3) || (s.k === 'prop' && s.y1 - s.y0 > 1.2))) continue;
              for (const MM of [M, 0.22]) {   // v325: thin margin 0.22 (> the near-plane corner reach, was 0.1 = the wall got clipped = see-through) // a player standing closer to the wall than the margin starts INSIDE the fat box: use a thin one then, so the camera still stops at the wall
                let t0 = 0, t1 = tmax, hit = true;
                for (const [o, d, lo, hi] of [[lx, dx, s.x0 - MM, s.x1 + MM], [lz, dz, s.z0 - MM, s.z1 + MM], [oy, dy, s.y0 - MM, s.y1 + MM]]) {
                  if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { hit = false; break; } continue; }
                  let p = (lo - o) / d, q = (hi - o) / d; if (p > q) { const w2 = p; p = q; q = w2; } t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) { hit = false; break; } }
                if (hit && t0 > 0) { if (t0 < tmax) tmax = t0; break; } if (hit && MM < 0.3) { tmax = Math.min(tmax, 0.02); break; }   /* v354: hugging a wall: the camera goes ON the head (it used to stop 10 % of the way along the line INTO the wall = you saw the inside of the building) */ } } } } } }
      for (let i = 1; i <= 8; i++) { const t = i / 8 * tmax; if (oy + dy * t < T(ox + dx * t, oz + dz * t) + 0.35) { tmax = Math.max(0.05, (i - 1) / 8 * tmax); break; } }
      this.camK = this.camK === undefined ? 1 : this.camK; const want = clamp(tmax, 0.02, 1);
      const tws = this.twK > 0.3, wantC = tws ? Math.max(want, 0.38) : want;   // v236 tower shaft: the camera never snaps all the way into the head (it flickered in and out of first person on every step slab above) and moves in smoothly
      this.camK = wantC < this.camK ? (tws ? this.camK + (wantC - this.camK) * Math.min(1, dt * 14) : wantC) : this.camK + (wantC - this.camK) * Math.min(1, dt * (tws ? 5 : 3));   // snap in, ease out
      if (this.camK < 1) { cam.set(ox + dx * this.camK, oy + dy * this.camK, oz + dz * this.camK); }
      if (!inHome && !this.drive) for (const q of this.info.track.boxes || []) { if (cam.y > q.h + 0.1) continue; if (cam.x > q.x0 - 0.1 && cam.x < q.x1 + 0.1 && cam.z > q.z0 - 0.1 && cam.z < q.z1 + 0.1) { this.camK = 0.08; cam.set(ox + dx * 0.08, oy + dy * 0.08, oz + dz * 0.08); break; } }   // v228 last safety net (GTA): a camera still inside a wall box goes back on the player
      { const cs = this.mission && this.mission.cs; if (cs && cs.on && !cs.dropping) {   // last safety net: a camera that still ended up inside a wall / floor / roof slab is put back on the player
        const L = cmbLayout(), px = cam.x - CMB.x, pz = cam.z - CMB.z, a = L.bucket.get(Math.floor(px / L.B) * 4099 + Math.floor(pz / L.B));
        if (a) for (const s of a) { if (!(s.k === 'wall' || s.k === 'roof' || s.k === 'floor')) continue; if (px > s.x0 - 0.12 && px < s.x1 + 0.12 && pz > s.z0 - 0.12 && pz < s.z1 + 0.12 && cam.y > s.y0 - 0.12 && cam.y < s.y1 + 0.12) { const kf = this.twK > 0.3 ? 0.38 : 0.02; this.camK = kf; cam.set(ox + dx * kf, oy + dy * kf, oz + dz * kf); break; } } } }
      { const cs = this.mission && this.mission.cs; if (cs && cs.on && !cs.dropping && !this.drive && !this.over && !(this.twK > 0.3) && this.me && this.me.body) {   /* v654: while SPECTATING the line starts at the WATCHED teammate's head, not at my own (dead) body: from my body to a camera 100 m away some wall was always in between, so the camera was pulled onto my corpse = 'stuck at my player'. */ /* v579 FINAL WALL NET (camera showing the inside of a room): the straight line from the PLAYER'S HEAD to the finished camera position must not cross a wall / roof / floor, and the camera stays 0.16 m off every one of them (the pivot smoothing, the peek lean or a fast turn could leave the camera on the other side of a wall from the player, or inside the thin wall box, so the wall was not drawn = you saw the room). It only acts when that happens, the normal fighting camera is not touched. */
        const bd = spec ? b : this.me.body, hx = bd.x, hy = bd.y + (spec ? 1.5 : this.prone ? 0.45 : this.crouch ? 1.0 : 1.5), hz = bd.z, L = cmbLayout(), Bk = L.B, lx = hx - CMB.x, lz = hz - CMB.z, dx2 = cam.x - hx, dy2 = cam.y - hy, dz2 = cam.z - hz, len = Math.hypot(dx2, dy2, dz2);
        if (len > 0.05 && L.bucket) { const seen = new Set(), n = Math.ceil(Math.hypot(dx2, dz2) / 3) + 1; let tm = 1; const MG = 0.16;
          for (let k = 0; k <= n; k++) { const px = lx + dx2 * k / n, pz = lz + dz2 * k / n, ci = Math.floor(px / Bk), cj = Math.floor(pz / Bk);
            for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const key = i * 4099 + j; if (seen.has(key)) continue; seen.add(key); const a0 = L.bucket.get(key), a1 = L.cbucket && L.cbucket.get(key); if (!a0 && !a1) continue; const a = a0 && a1 ? a0.concat(a1) : a0 || a1;
              for (const q of a) { if (!(q.k === 'wall' || q.k === 'roof' || q.k === 'floor')) continue;
                if (lx > q.x0 - 0.3 && lx < q.x1 + 0.3 && lz > q.z0 - 0.3 && lz < q.z1 + 0.3 && hy > q.y0 - 0.3 && hy < q.y1 + 0.3) continue;   // the head itself is touching this box (a wall hugged from the side): the older checks handle that case
                let t0 = 0, t1 = 1, hit = true;
                for (const [o, d, lo, hi] of [[lx, dx2, q.x0 - MG, q.x1 + MG], [hy, dy2, q.y0 - MG, q.y1 + MG], [lz, dz2, q.z0 - MG, q.z1 + MG]]) {
                  if (Math.abs(d) < 1e-7) { if (o < lo || o > hi) { hit = false; break; } continue; }
                  let p = (lo - o) / d, r = (hi - o) / d; if (p > r) { const w2 = p; p = r; r = w2; } t0 = Math.max(t0, p); t1 = Math.min(t1, r); if (t0 > t1) { hit = false; break; } }
                if (hit && t0 < tm) tm = t0; } } }
          if (tm < 1) { const kk = Math.max(0.02, tm); cam.set(hx + dx2 * kk, hy + dy2 * kk, hz + dz2 * kk); this.camK = Math.min(this.camK === undefined ? 1 : this.camK, kk); this._wallNet = (this._wallNet || 0) + 1; } } } }
      if (cam.y < T(cam.x, cam.z) + 0.35) cam.y = T(cam.x, cam.z) + 0.35;
      { const cs = this.mission && this.mission.cs; if (cs && cs.on && cs.hall) { const c = cs.hall.clampXZ(cam.x, cam.z, 0.2); cam.x = c[0]; cam.z = c[1]; if (cam.y > cs.hall.gy + 5.7) cam.y = cs.hall.gy + 5.7; } }   /* v689: the camera of the training hall never leaves it (no seeing through the walls / roof) */
      { const cs = this.mission && this.mission.cs, g = this.me && this.me.model && this.me.model.group;   // v214 (PUBG): squeezed against a wall / in a stair shaft the camera ends up almost inside the head: hide the body then (first-person view) instead of staring into it
        if (g && cs && cs.on && !cs.dropping && !this.drive && !this.over) { const dd = cam.distanceTo(this.camTarget); const hT = this.twK > 0.3 ? 0.5 : 0.7, sT = this.twK > 0.3 ? 1.0 : 0.95; if (g.visible && dd < hT) { g.visible = false; this._bodyHid = true; } else if (!g.visible && this._bodyHid && dd > sT) { g.visible = true; this._bodyHid = false; } }
        else if (g && this._bodyHid) { g.visible = true; this._bodyHid = false; } }
      { const g2 = this.me && this.me.model && this.me.model.group; if (g2) { if (fpScope) { if (g2.visible) { g2.visible = false; this._scHid = true; } } else if (this._scHid) { g2.visible = true; this._scHid = false; } } }
    }
    if (this.shake > 0.01) { const k = this.shake * 0.5; this.camera.position.x += (Math.random() - 0.5) * k; this.camera.position.y += (Math.random() - 0.5) * k * 0.7; this.camera.position.z += (Math.random() - 0.5) * k; this.shake *= Math.exp(-7 * (this.lastDt || 0.016)); } else this.shake = 0;
    {
      if (this.me && this.me.model) this.me.model.group.rotation.z = this.leanV * 0.06; }
    { const sc = this._scEl || (this._scEl = document.getElementById('scope')); if (sc) { const r = fpScope ? (this.leanV || 0) * 11.5 : 0; if (r !== this._scR) { this._scR = r; sc.style.rotate = r ? r.toFixed(2) + 'deg' : ''; } } }
    /* v573: WALK / RUN SWAY through every scope (red dot sight pictures and the sniper scope): the view bobs with your steps (stronger when running, less when crouched, almost none when lying), the gun picture bobs a little too; standing still gives a slow breathing sway. Same angles on phone and laptop. */
    { const bd = this.me && this.me.body, sp0 = bd ? Math.hypot(bd.vx || 0, bd.vz || 0) : 0, air = bd && bd.grounded === false, mvK = air ? 0.5 : clamp(sp0 / 6.5, 0, 1.3), stK = this.prone ? 0.22 : this.crouch ? 0.55 : 1, zf = clamp(this.camera.fov / 62 * 1.8, 0.3, 1), bz = clamp(Math.sqrt(62 / Math.max(6, this.camera.fov)), 1, 2.2);
      this._swT = (this._swT || 0) + dt * (1.4 + sp0 * 1.05); this._swB = (this._swB || 0) + dt * 1.25;
      this._swA = lerp(this._swA || 0, mvK * stK, Math.min(1, dt * 7)); const A0 = this._swA, I0 = (1 - Math.min(1, A0 * 1.4)) * stK * bz;
      this._swYaw = Math.sin(this._swT) * 0.009 * A0 * zf + Math.sin(this._swB * 0.83) * 0.0013 * I0; this._swPit = (Math.sin(this._swT * 2 + 0.6) * 0.5 + 0.5) * 0.015 * A0 * zf + Math.sin(this._swB) * 0.0017 * I0;
      this._gx = Math.sin(this._swT) * 6 * A0 + Math.sin(this._swB * 0.83) * 1.2 * I0; this._gy = (Math.cos(this._swT * 2) * 0.5 + 0.5) * 8 * A0 + Math.sin(this._swB) * 1.6 * I0; }
    { const ad = this._adsEl; if (ad && this.acog) { const k = this._adsKick = Math.max(0, (this._adsKick || 0) - dt * 7), r = (this.leanV || 0) * 11.5, t = 'translate(' + (this._gx || 0).toFixed(1) + 'px,' + ((this._gy || 0) + k * k * 22).toFixed(1) + 'px) rotate(' + r.toFixed(2) + 'deg) scale(' + (1 + k * 0.025).toFixed(3) + ')'; if (t !== this._adsT) { this._adsT = t; ad.style.transform = t; } } }   /* v564: the sight picture kicks up when you fire and tilts when you peek */
    if (fpScope) { const cc = this.camera.position; this.camera.lookAt(cc.x - Math.sin(this.camYaw) * cp * 20, cc.y - sp * 20, cc.z - Math.cos(this.camYaw) * cp * 20); this.camera.rotateZ(-(this.leanV || 0) * 0.2); this.camera.rotateX(this._swPit || 0); this.camera.rotateY(this._swYaw || 0); }   /* v500 PUBG: peeking while scoped TILTS the whole scope view (about 11 degrees) */   // v314: first-person scope: look ALONG the view (the old look-at-the-pivot pointed at the sky from 5 cm away = a solid blue scope)
    else { /* v356 STAIR CAMERA: when a wall / ceiling pulls the camera in close to the head (stairwells!) the old "look at the pivot" from a few centimetres away swung up to the sky and every little step moved it. Near the head the view now simply looks ALONG the aim direction (yaw + pitch), blended in as the camera gets closer */
      const cc = this.camera.position, tx0 = this.camTarget.x - cc.x, ty0 = this.camTarget.y + 0.2 - cc.y, tz0 = this.camTarget.z - cc.z, dl = Math.hypot(tx0, ty0, tz0) || 1, bx = -Math.sin(this.camYaw) * cp, by = -sp, bz = -Math.cos(this.camYaw) * cp;
      const w = clamp(Math.max((1 - (this.camK === undefined ? 1 : this.camK)) * 3, dl < 1.6 ? 1 - (dl - 0.6) / 1.0 : 0), 0, 1);
      if (w <= 0.001) this.camera.lookAt(this.camTarget.x, this.camTarget.y + 0.2, this.camTarget.z);
      else { let vx = tx0 / dl * (1 - w) + bx * w, vy = ty0 / dl * (1 - w) + by * w, vz = tz0 / dl * (1 - w) + bz * w; const vl = Math.hypot(vx, vy, vz) || 1; this.camera.lookAt(cc.x + vx / vl * 10, cc.y + vy / vl * 10, cc.z + vz / vl * 10); } }
    { const cs8 = this.mission && this.mission.cs; if (cs8 && cs8.spec && !this.drive) this.mirrorCam(cs8, dt); else if (this._mirOn) this.mirrorOff(cs8); }   // v773: a spectator sees EXACTLY the screen of the player he watches
  }
  /* v773: SPECTATOR MIRROR. The watched player streams his real camera (offset from his body, orientation, zoom, scope kind); the spectator applies it smoothly on top of the watched player's own (already smooth) body position. Not fresh / no data (old client, droid, plane) = the old camera behind him. */
  mirrorCam(cs, dt) {
    const g = cs.spec && cs.spec.id != null ? cs.mates.get(cs.spec.id) : null, cm = g && g.cm, now = performance.now();
    if (!cm || now - cm.t > 3000 || (g.ph | 0) < 2 || !(g.y > -90) || !Number.isFinite(g.x + g.y + g.z)) { if (this._mirOn) this.mirrorOff(cs); return; }
    const k = this._mirOn && this._mirId === g.id ? 1 - Math.exp(-Math.min(dt, 0.1) * 22) : 1, q = this._mQ || (this._mQ = new THREE.Quaternion()), qt = this._mQt || (this._mQt = new THREE.Quaternion());
    qt.set(cm.q[0], cm.q[1], cm.q[2], cm.q[3]); if (qt.lengthSq() < 0.5) return; qt.normalize();
    if (k >= 1) { this._mO = { x: cm.ox, y: cm.oy, z: cm.oz }; q.copy(qt); this._mF = cm.f; } else { const o = this._mO; o.x += (cm.ox - o.x) * k; o.y += (cm.oy - o.y) * k; o.z += (cm.oz - o.z) * k; q.slerp(qt, k); this._mF += (cm.f - this._mF) * k; }
    this._mirOn = true; this._mirId = g.id; const o = this._mO, c = this.camera;
    c.position.set(g.x + o.x, g.y + o.y, g.z + o.z); c.quaternion.copy(q); if (Math.abs(c.fov - this._mF) > 0.01) { c.fov = this._mF; c.updateProjectionMatrix(); }
    const fl = cm.fl | 0, sco = !!(fl & 1), acg = !!(fl & 2) && sco, bn = !!(fl & 4) && sco, bd = document.body.classList;
    this.scoped = sco; this.acog = acg; this.scopeLvl = cm.sz; if (bd.contains('scoped') !== sco) bd.toggle('scoped', sco); if (bd.contains('acog') !== acg) bd.toggle('acog', acg);
    const ad = this._adsEl || document.getElementById('ads'); if (ad) { const ak = acg ? cm.ak : ''; if (ad.dataset.k !== ak) ad.dataset.k = ak; const on = acg && !!ak; if (bd.contains('ads') !== on) bd.toggle('ads', on); if (on) { const t = 'rotate(' + (cm.lv * 11.5).toFixed(2) + 'deg)'; if (t !== this._mAdsT) { this._mAdsT = t; ad.style.transform = t; } } }
    if (bd.contains('binoc') !== bn) bd.toggle('binoc', bn);
    const sc = this._scEl || (this._scEl = document.getElementById('scope')); if (sc) { const r = sco && !acg ? cm.lv * 11.5 : 0; if (r !== this._scR) { this._scR = r; sc.style.rotate = r ? r.toFixed(2) + 'deg' : ''; } }
    const hs = cs._mirHide || (cs._mirHide = new Set()); hs.clear(); const near1 = Math.hypot(c.position.x - g.x, c.position.y - (g.y + 1.2), c.position.z - g.z) < 1.1;
    if (sco || near1) hs.add(g.id);   // first person / scope: his own body is not drawn around the camera
    for (const [id, q] of cs.mates) { if (id === g.id || !q.m) continue;
      if (sco || near1) { const dx = c.position.x - q.x, dz = c.position.z - q.z, dy = c.position.y - (q.y + 1.0); if (dx * dx + dz * dz + dy * dy < 5.8) hs.add(id); }   // v776: nobody is drawn right on the lens of a scoped / first-person view (two soldiers stood in the scope picture of the watched player)
      if (q.nm && q.nm === g.nm && q.at < g.at - 1500) hs.add(id); }   // v776: an old copy of the same player (he reconnected: old id) is not drawn
  }
  mirrorOff(cs) { this._mirOn = false; this._mirId = null; if (cs) { const hs = cs._mirHide; cs._mirHide = null; if (hs && cs.mates) for (const id of hs) { const g = cs.mates.get(id); if (g && g.m) g.m.group.visible = true; } } this.camInit = false; this._mAdsT = ''; }
  updateLights() {
    if (this.dn && this._tOpt !== OPT.time) { this._tOpt = OPT.time; if (window.applyTime) window.applyTime(); }
    const t = this.camTarget; this.cullFar(this.lastDt || 0.016);
    this.sun.position.set(t.x + this.sunDir.x, t.y + this.sunDir.y, t.z + this.sunDir.z); this.sun.target.position.copy(t);
    if (this.dn) {
      if (this.weather) this.weather.update(this.lastDt || 0.016, this.camera.position, this.camTarget);
      this.dn.update(this.lastDt || 0.016);
      const mo = this.dn.moon, md = this.moonDir; if (md) { mo.position.set(t.x + md.x, t.y + md.y, t.z + md.z); mo.target.position.copy(t); }
      if (this.dn.night !== this.nightOn) { this.nightOn = this.dn.night; this.lightsOn = this.nightOn; if (this.drive && !this.paxMode) this.applyLights(this.drive); }   // headlights come on at dusk, off at dawn (L still toggles them)
    }
  }

  // ---- HUD
  count(txt) { const el = $('hud-count'); el.textContent = txt; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  toast(txt, secs) {   // v849: Jang (city) matches had NO toast at all -> one shared message bar at the top
    if (this.meta.city) { if (document.body.classList.contains('jang-mode') && window.jangMsg) window.jangMsg(txt, secs); return; } const el = $('hud-toast'); el.textContent = txt; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  rank() {
    const b = this.me.body; let r = 1;
    const myFin = this.finishedMap.get(this.localId) ?? (this.finished && !this.multi ? 1 : null);
    if (myFin) return myFin;
    for (const rm of this.remotes.values()) {
      const f = this.finishedMap.get(rm.id);
      if (f) r++; else if (rm.has && rm.z < b.z - 0.5) r++;
    }
    return r;
  }
  hud(dt) {
    this.hudT += dt;
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) $('hud-hint').classList.add('fade'); }
    if (this.hudT < 0.066) return; this.hudT = 0;
    const lt = this.levelTime, el = Math.max(0, Math.floor(lt));  // unlimited time: the clock just counts up
    const tm = $('hud-timer'); tm.textContent = `${Math.floor(el / 60)}:${String(el % 60).padStart(2, '0')}`; tm.classList.remove('low');
    { const one = !this.multi && !this.meta.free; $('hud-hint').classList.toggle('single', one); document.body.classList.toggle('single', one); }
    $('hud-obj').classList.add('hidden');
    $('hud-rank').textContent = this.meta.city ? 'Punjabi GTA' : this.multi ? ord(this.rank()) + ' / ' + this.players.length : `${Math.max(0, Math.round(clamp(-this.me.body.z / -this.info.finishZ, 0, 1) * 100))}%`;
    const total = -this.info.finishZ;
    const set = (id, z) => { const d = this.dots.get(id); if (d) d.style.left = (clamp(-z / total, 0, 1) * 100) + '%'; };
    set(this.localId, this.me.body.z);
    for (const r of this.remotes.values()) set(r.id, r.has ? r.z : 0);
    const hint = $('click-hint'), want = !this.over && !this.menuOpen && !document.body.classList.contains('cursor-mode') && document.pointerLockElement !== canvas;
    if (want !== hint.classList.contains('show')) hint.classList.toggle('show', want);
    { const tb2 = $('t-bat'); if (tb2) tb2.classList.toggle('cd', this.batCd > 0); }
    if (this.multi) $('hud-net').textContent = `ping ${Math.round(app.net.rtt)} ms`;
  }

  render() { if (window.__hallHold && hallS) return;   /* v761: while the hangar is on screen the hidden match is NOT drawn every frame (it doubled the work and made the hangar hang on laptops); one frame now and then keeps its shaders warm */
    const sm = renderer.shadowMap; if (this._plSh) { sm.autoUpdate = false; } else if (Q.shHalf && Q.shadows) {   /* v652: inside the plane the sun's shadow map is FROZEN (it was switched back on here every frame, and on a laptop redrawn every 2nd frame while the light moved 34 m/s = the soldier's self-shadow flickered) */ sm.autoUpdate = false; sm.needsUpdate = ((Q.shN = (Q.shN | 0) + 1) & 1) === 0; } else if (!sm.autoUpdate) sm.autoUpdate = true;   /* v513: laptop under 40 fps: the sun's shadow map is redrawn every 2nd frame (about a third less drawing) */
    renderer.render(this.scene, this.camera); if (this.fpvK && this._fpv && !this.over) { const c = renderer.domElement; this._fpv.draw(renderer, c.width, c.height, this._adsKick || 0, (this.leanV || 0) * 0.35); } }   /* v794: the 3D gun of the no-scope aim view, drawn over the finished frame */

  destroy() { if (this.phone) { this.phone.dispose(); this.phone = null; } document.body.classList.remove('aa-lock'); if (this.gjet) { try { clearInterval(this.gjet.guard); if (this.gjet.hud) this.gjet.hud.remove(); if (this.gjet.btn) this.gjet.btn.remove(); } catch (e) { /* noop */ } this.gjet = null; }   /* v858 GTA jetpack HUD */
    setJangSet(false);
    try { this.toggleWheel(false); } catch (e) { /* ignore */ }
    if (this.mission) { this.mission.destroy(); this.mission = null; }
    if (this.wanted) { this.wanted.dispose(); this.wanted = null; }
    if (this.copGhosts) { this.copGhosts.dispose(); this.copGhosts = null; }
    if (this.peds) { this.peds.dispose(); this.peds = null; }
    A.setInGame(false);
    A.stopMusic(); A.engineStop(); A.sirenStop(); A.sirenFar(0); A.rainSet(0); A.seaSet(0); A.swimSet(false); A.carEngineStop(); A.skidStop(); { const uw = $('uw'); if (uw) uw.classList.remove('on'); } document.body.classList.remove('sky-swap'); document.body.classList.remove('city-mode'); A.carEngineStop(); A.skidStop(); A.hornStop(); A.cityAmbience(false); document.body.classList.remove('driving'); document.body.classList.remove('near-car'); document.body.classList.remove('near-swing');
    document.body.classList.remove('in-race', 'jang-mode', 'scoped', 'binoc', 'acog', 'ads', 'paxing'); { const dw = document.getElementById('dn-warn'); if (dw) dw.style.display = 'none'; }   /* v589: no 'IS DOWN' banner left over in the lobby / menus */ try { this.nadeArc && this.nadeArc(null); } catch (e) { /* not built yet */ } { const ch = $('rscope-chip'); if (ch) ch.style.display = 'none'; } document.body.classList.remove('big-map'); document.body.classList.remove('single'); $('pause').classList.add('hidden'); this.menuOpen = false;
    $('hud').classList.add('hidden');
    $('hud-count').textContent = ''; $('hud-toast').classList.remove('show'); { const fx = $('hud-fx'); if (fx) fx.innerHTML = ''; }
    for (const r of this.remotes.values()) r.dispose(this.scene);
    this.me.model.dispose(); this.scenery.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } });
    this.scene.clear();
  }
}

// ------------------------------------------------------------------ UI / flow
const screens = ['title', 'profile', 'levels', 'mp', 'cmb', 'lobby', 'results', 'help'];
function homeMode(m) { const t = $('s-title'); if (t) { t.classList.toggle('mode-gta', m === 'gta'); t.classList.toggle('mode-home', m !== 'gta'); t.classList.toggle('hl-g', m === 'gta'); const lg = t.querySelector('.logo-main'); if (lg) lg.textContent = m === 'gta' ? 'PUNJABI GTA' : 'HARIS GAMES'; } }
function show(name) {
  for (const s of screens) { const el = $('s-' + s); el.classList.toggle('active', s === name); el.classList.remove('hidden'); }
  if (name === 'title') homeMode('home');
  { const was = app.screen; if (name === 'lobby' && was !== 'lobby') { try { A.blockMenuMusic(true); } catch (e) { /* noop */ } if (window.phGuide) window.phGuide.voiceHint(); } else if (was === 'lobby' && name !== 'lobby') { try { A.blockMenuMusic(false); } catch (e) { /* noop */ } } }   /* v429: no menu music in the lobby: it would leak into the voice chat */
  if (name === 'cmb') { try { window.__hlPaint && window.__hlPaint(); } catch (e) { /* noop */ } }
  if (name === 'cmb' && stage) { try { stage.setTitle(app.char); stage.setPreview(app.char, app.skin); } catch (e) { /* stage not ready */ } }   /* v574: the combat menu shows YOUR player on the left, the buttons on the right (like the choose-player page) */
  app.screen = name; document.body.classList.toggle('in-lobby', name === 'lobby'); try { voiceUI(); } catch (e) { /* voice not ready yet */ }
  try { musicBtn(name); } catch (e) { /* noop */ }
  try { lobbyDock(name === 'lobby'); } catch (e) { /* noop */ }
}
/* v675 ONE HEADER ROW in the lobby: the mic / speaker box and the MUTE MUSIC button used to float at fixed spots of their own and piled up on SETTINGS, CHAT and the players list. In the lobby they now sit IN the header row (next to CHAT and SETTINGS) and go back to the page when you leave, so no page keeps a button that belongs to another page */
function lobbyDock(on) { const d = $('lobby-dock'); if (!d) return; const vc = document.getElementById('vc'), mm = document.getElementById('mm-btn');
  if (on) { if (vc && vc.parentNode !== d) d.insertBefore(vc, d.firstChild); if (mm && mm.parentNode !== d) d.insertBefore(mm, $('lchat-t')); }
  else { if (vc && vc.parentNode === d) document.body.appendChild(vc); if (mm && mm.parentNode === d) document.body.appendChild(mm); }
  if (on) setTimeout(lobbyChatPlace, 30); }
// v357: the MUTE MUSIC button (title, character select, lobby and the other menu pages; laptop + phone). It only stops the background music: sound effects, the team mic and the speaker are separate and never touched.
// v402: a button that answers a finger on touchend itself (phones: the game's look / joystick handlers swallow the later click) and a mouse click, never twice
const tapBtn = (el, fn) => { let t0 = 0; const run = (e) => { e.preventDefault(); e.stopPropagation(); const n = performance.now(); if (n - t0 < 400) return; t0 = n; fn(e); }; el.addEventListener('touchend', run, { passive: false }); el.addEventListener('click', run); };
// v402: a volume slider that follows the finger by itself (phones: the native slider did not move inside the pause menu)
const touchSlider = (el) => { const set = (e) => { const t = e.touches && e.touches[0]; if (!t) return; const r = el.getBoundingClientRect(), k = Math.max(0, Math.min(1, (t.clientX - r.left) / Math.max(1, r.width))), mn = +el.min || 0, mx = +el.max || 100; el.value = String(Math.round(mn + k * (mx - mn))); if (el.oninput) el.oninput(); e.preventDefault(); e.stopPropagation(); }; el.addEventListener('touchstart', set, { passive: false }); el.addEventListener('touchmove', set, { passive: false }); };
function musicBtn(name) {
  let b = document.getElementById('mm-btn');
  if (!b) {
    b = document.createElement('button'); b.id = 'mm-btn'; b.type = 'button';
    const upd = () => { const m = A.isMusicMuted(); b.innerHTML = '<span aria-hidden="true">' + (m ? '\u{1F507}' : '\u{1F3B5}') + '</span> ' + (m ? 'MUSIC OFF' : 'MUTE MUSIC'); b.classList.toggle('off', m); b.setAttribute('aria-pressed', m ? 'true' : 'false'); };
    tapBtn(b, () => { A.initAudio(); A.setMusicMuted(!A.isMusicMuted()); });
    window.addEventListener('ph-musicmute', upd); upd(); document.body.appendChild(b);
  }
  { const row = document.querySelector('#s-title .menu .row'), hb = document.getElementById('b-help');   /* v793: on the main page the music button sits in the top row next to HOW TO PLAY (and SETTINGS); on the other pages it is back on the page itself */
    if (name === 'title' && row && hb) { if (b.parentNode !== row) row.insertBefore(b, hb); } else if (b.parentNode === row && row) document.body.appendChild(b); }
  b.style.display = ['title', 'profile', 'lobby'].includes(name) ? 'block' : 'none'; b.classList.toggle('tr', name === 'profile' || name === 'lobby');   /* v405: also in the lobby */   /* v363: only on the title page and the choose-player page (top right there); not on the pages after */
}
let toastTimer = 0;
/* v471: dropping a pin shows only a small flag at the top (no sentence in the middle of the screen) */
function pinFlag(txt) { let el = document.getElementById('pinflag'); if (!el) { el = document.createElement('div'); el.id = 'pinflag'; el.style.cssText = 'position:fixed;left:calc(50% + 72px);top:calc(max(env(safe-area-inset-top),0px) + 74px);z-index:3;pointer-events:none;font:800 13px/1 system-ui,sans-serif;color:#fff;background:rgba(20,24,34,.35);border:1px solid rgba(255,255,255,.35);border-radius:10px;padding:3px 8px;opacity:0;transition:opacity .2s;text-shadow:0 1px 2px #000;white-space:nowrap'; document.body.appendChild(el); } el.textContent = txt; el.style.opacity = '1'; clearTimeout(pinFlag.t); pinFlag.t = setTimeout(() => { el.style.opacity = '0'; }, 2200); }
// v849: shared in-match message bar (Jang) - big white text at the top, same on phone and laptop
let jangMsgTimer = 0;
window.jangMsg = function (msg, secs) {
  const el = $('jang-msg'); if (!el || !msg) return;
  el.textContent = String(msg); el.classList.toggle('long', String(msg).length > 38); el.classList.add('show');
  clearTimeout(jangMsgTimer);
  jangMsgTimer = setTimeout(() => el.classList.remove('show'), Math.max(1800, Math.min(6000, ((+secs || 2.2) * 1000) + String(msg).length * 20)));
};
function gtoast(msg) { const el = $('toast-global'); el.textContent = msg; try { const vb = document.getElementById('ver-bar'); el.style.setProperty('--tg-lift', vb ? (vb.offsetHeight + 8) + 'px' : '0px'); } catch (e) { /* ignore */ } el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), Math.max(3200, Math.min(7000, 1800 + String(msg).length * 55))); }   // v715: longer messages stay up longer; the toast lifts under the NEW VERSION bar

// ---- zombie skin toggle (looks only; the other players see it too)
function setZomBtn() { const b = $('b-zom'); if (b) b.textContent = 'ZOMBIE SKIN: ' + (app.zom ? 'ON' : 'OFF'); }
$('b-zom').onclick = () => { A.initAudio(); A.sfx.click(); app.zom = !app.zom; try { localStorage.setItem('ph_zom', app.zom ? '1' : '0'); } catch (e) { /* private mode */ } setZomBtn(); if (app.net && app.room) app.net.send({ t: 'zom', zom: app.zom }); };

// ---- character cards
function charCards(container, opts) {
  container.innerHTML = '';
  SKINS.filter((c) => opts.jang ? c.jang : c.skin < 8).forEach((c) => {
    const d = document.createElement('div'); d.className = 'card'; d.dataset.id = c.skin;
    d.innerHTML = `<img alt="${c.name}" src="${thumbs[c.skin] || ''}"><b style="color:${c.color}">${c.name.replace(" ", "<br>").replace("-", "-<br>")}</b>`;   /* v577: last name under the first name */
    d.onclick = () => opts.onPick(c.skin);
    container.appendChild(d);
  });
  container.classList.toggle('many', !opts.jang); container.classList.toggle('five', !!opts.jang);
}
function markChars(container, sel, takenSlots, takenSkins) {   // GTA heroes (0..3) are taken by slot, the Jang soldiers (4..8) by look
  container.querySelectorAll('.card').forEach((d) => {
    const id = +d.dataset.id;
    d.classList.toggle('sel', id === sel);
    d.classList.toggle('taken', id !== sel && !!(id < 4 ? takenSlots && takenSlots.has(id) : takenSkins && takenSkins.has(id)));
  });
}
function levelCards(container, opts) {
  container.innerHTML = '';
  let num = 0;
  LEVEL_META.forEach((m) => {
    if (m.hidden) return; num++;
    const d = document.createElement('div'); d.className = 'card'; d.dataset.id = m.id;
    d.style.background = `linear-gradient(160deg, ${m.colors[0]}cc, ${m.colors[1]}cc)`;
    const b = best(m.id);
    d.innerHTML = `<div><h4>${num}. ${m.name}</h4><div class="stars">${'★'.repeat(m.stars)}${'☆'.repeat(5 - m.stars)}</div></div><div class="blurb">${m.blurb}</div><div class="meta">${m.sub} &bull; no time limit${b ? ' &bull; best ' + fmtT(b) : ''}</div>`;
    d.onclick = () => opts.onPick(m.id);
    container.appendChild(d);
  });
}

// ---- thumbnails of the three characters (rendered once with a temporary GL context)
async function makeThumbs(skins = [0, 1, 2, 3], fall = false, px = 1) {   // fall = the skydiving pose seen from behind and above (used to make the loading-screen pictures)
  // the heroes are GLB models that load in the background: wait until every one is in (or failed), then take the pictures
  const heroes = skins.map((i) => makeSkin(i));
  for (let w = 0; w < 100 && heroes.some((c) => c.ready === false && !c.failed); w++) await new Promise((res) => setTimeout(res, 200));
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(px); r.setSize(256, 320, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0x000000, 0);
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#b9a4ff', 1.6));
  const dl = new THREE.DirectionalLight('#ffffff', 2.6); dl.position.set(3, 5, 6); sc.add(dl);
  const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.7;
  const cam = new THREE.PerspectiveCamera(30, 256 / 320, 0.1, 50); if (fall) { cam.position.set(0, 4.2, -6.2); cam.lookAt(0, 0.9, 0); } else { cam.position.set(0, 1.25, 6.6); cam.lookAt(0, 0.98, 0); }
  const out = [];
  for (let i = 0; i < heroes.length; i++) {
    const c = heroes[i]; c.group.rotation.y = fall ? 0 : -0.35; sc.add(c.group); if (fall) for (let k = 0; k < 40; k++) c.update(0.05, { speed: 0, grounded: false, vy: -20, stun: 0, dive: 0, celebrate: false, skydive: 1 }); c.update(0.016, { speed: 0, grounded: true, vy: 0, stun: 0, dive: 0, celebrate: false }); c.update(0.016, { speed: 0, grounded: true, vy: 0, stun: 0, dive: 0, celebrate: false });
    r.render(sc, cam); out.push(r.domElement.toDataURL('image/png')); sc.remove(c.group); c.dispose();
  }
  pm.dispose(); r.dispose(); r.forceContextLoss();
  return out;
}

// ---- profile screen
function openProfile(mode) {
  app.mode = mode; if (mode !== 'combat') app.combat = false;
  const jang = mode === 'combat';
  if (jang && app.skin < 4) { app.skin = app.skin === 2 ? 8 : 4 + (app.skin % 4); app.char = app.skin % 4; }
  $('inp-name').value = app.name;
  $('profile-title').textContent = 'Choose your player';
  $('s-profile').classList.toggle('mode-jang', jang);
  const pvName = () => { const c = SKINS.find((k) => k.skin === app.skin); $('pv-name').innerHTML = c ? c.name.replace(' ', '<br>').replace('-', '-<br>') : ''; $('pv-name').style.setProperty('--c', c ? c.color : '#fff'); };
  charCards($('char-cards'), { jang, onPick: (skin) => { const old = app.char; app.skin = skin; app.char = skin % 4; markChars($('char-cards'), skin); stage.setPreview(app.char, skin); if (old !== app.char) stage.chars[old].show = false; pvName(); A.sfx.select(); } });
  markChars($('char-cards'), app.skin);
  stage.setTitle(app.char); stage.setPreview(app.char, app.skin); pvName(); setZomBtn();
  { const bar = $('pv-anims'); if (!bar.dataset.ok) { bar.dataset.ok = 1; ['idle', 'walk', 'run', 'wave', 'aim', 'rifle'].map((id) => ANIMS.find((a) => a.id === id)).filter(Boolean).forEach((a) => { if (a.id === 'aim') { const br = document.createElement('i'); br.className = 'pv-br'; bar.appendChild(br); }   /* v425: IDLE WALK RUN WAVE on the first row, RIFLE AIM + RIFLE WALK on the second */ const b = document.createElement('button'); b.className = 'pv-b'; b.dataset.a = a.id; b.textContent = a.label; b.onclick = () => { A.initAudio(); A.sfx.click(); stage.pv.anim = a.id; stage.pv.t = 0; bar.querySelectorAll('.pv-b').forEach((x) => x.classList.toggle('on', x === b)); }; bar.appendChild(b); }); }
    stage.pv.anim = 'idle'; bar.querySelectorAll('.pv-b').forEach((x) => x.classList.toggle('on', x.dataset.a === 'idle')); }
  show('profile');
}
/* v427: AUTO AIM is optional only when ONE team plays against the bots; with 2+ teams (players fight each other) it is locked off and greyed */
function aaLocked() { return !!(race && race.jang && race.jangTeam && (race.jangTeam.nTeams | 0) > 1); }
function aaOn() { return !!OPT.autoAim && !aaLocked(); }
/* v426: a missing required field: red outline + shake + red text under it (cleared as soon as the player types) */
function needField(inp, msg) {
  if (!inp) return false;
  const anchor = inp.id === 'lobby-tname' ? $('lobby-tbar') : (inp.closest('label') || inp);
  let m = anchor.nextElementSibling; if (!m || !m.classList || !m.classList.contains('need-msg')) { m = document.createElement('div'); m.className = 'need-msg'; anchor.insertAdjacentElement('afterend', m); }
  m.textContent = msg; inp.classList.remove('need-shake'); void inp.offsetWidth; inp.classList.add('need', 'need-shake');
  const clr = () => { inp.classList.remove('need', 'need-shake'); if (m.parentNode) m.remove(); inp.removeEventListener('input', clr); };
  inp.addEventListener('input', clr); try { inp.focus(); } catch (e) { /* noop */ }
  return false;
}
function readName() {
  let n = $('inp-name').value.trim().replace(/[<>&"']/g, '').slice(0, 14);
  if (!n) n = ['Haris', 'Speedy', 'Bouncy', 'Zippy'][Math.floor(Math.random() * 4)] + Math.floor(Math.random() * 90 + 10);
  app.name = n; localStorage.setItem('ph_name', n); localStorage.setItem('ph_char', String(app.char)); localStorage.setItem('ph_skin', String(app.skin));
  return n;
}

// ---- single player
function openLevels() {
  levelCards($('level-cards'), { onPick: (id) => { A.sfx.go(); startSingle(id); } });
  show('levels');
}
/* v628 SMALL iPHONES (SE, 6, 7, 8: 3 GB) ran out of memory in Jang (Safari: "a problem repeatedly occurred"). For a Jang match only: the big sounds are released (audio.trimForJang, every iPhone) and a small iPhone starts on the LOW graphics (no shadow maps, smaller picture) unless the player chose a level in the menu. Starting GTA puts the graphics back (see startSingle). */
const TINY_IOS = IS_IOS && (() => { try { const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height); return a <= 375 && b <= 667; } catch (e) { return false; } })();
function jangLean() {
  if (IS_IOS) { try { A.trimForJang(); } catch (e) { /* noop */ } }
  try { if (TINY_IOS && !Q.low && !Q.pretty && localStorage.getItem('ph_low') === null && !Q.tinyAuto) { Q.tinyAuto = true; Q.low = true; applyGfx(); } } catch (e) { /* noop */ }
}
function startJang(team) { jangLean(); preloadAssets('jang'); startSingle(0, true, team && team.seed); if (race && race.mission) { race.jangTeam = team ? { ...team, net: app.net } : null; if (team && app.pendingCars) { race.onCars(app.pendingCars); app.pendingCars = null; } race.combatOnly = true; race.onCombatDone = leaveToTitle; race.onBackToRoom = backToRoom; race.mission.autoCombat(); } }   // v214: Jang solo, one place (RESTART used to start GTA)
function startSingle(levelIdx, jang, jseed) {
  A.initAudio();
  if (!jang) { try { A.untrimJang(); if (Q.tinyAuto) { Q.tinyAuto = false; Q.low = false; applyGfx(); } } catch (e) { /* noop */ } }   /* v628: GTA never keeps Jang's small-iPhone settings */
  if (race) { race.destroy(); race = null; }
  app.level = levelIdx;
  try { const cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setClearColor(cc, ca); } catch (e) { /* never block the start */ }   // v489: the old profile-page podium picture must not stay on the canvas until the first frame
  race = new Race(levelIdx, [{ id: 1, name: app.name, char: app.char, skin: app.skin, zom: app.zom }], 1, { multi: false, jang: !!jang, t0: performance.now() + (LEVEL_META[levelIdx] && LEVEL_META[levelIdx].city ? -50 : 3600), seed: 1 + Math.floor(Math.random() * 1e9), jseed: jseed | 0 }); race.syncAct();
  resize();
  show('none');
  $('s-results').classList.add('hidden');
  tryLock();
  if (!jang) { const r = race; preloadAssets('gta').then(() => { if (race === r && r.multi === false) { try { r.warmUp(); } catch (e) { /* ignore */ } } }).then(() => loadScreen.finish()); }   // v220: all files first, one off-screen draw of everything, then the game starts
}

// ---- results
app.showResults = function (r) {
  const list = $('res-list'); list.innerHTML = '';
  r.rows.forEach((row) => {
    const d = document.createElement('div'); d.className = 'res-row' + (row.win ? ' win' : '');
    const c = CHARACTERS[row.char];
    d.innerHTML = `<div class="place">${row.place <= 3 ? MEDAL[row.place - 1] : row.place}</div><div class="nm"><i style="background:${c.color}"></i>${row.name.replace(/[<>&]/g, '')}${row.self ? ' <small>(you)</small>' : ''}</div><div class="tm">${row.tm}</div>`;
    list.appendChild(d);
  });
  $('res-title').textContent = r.title; $('res-sub').textContent = r.sub || '';
  const retry = $('b-res-retry'), next = $('b-res-next');
  if (r.single) {
    retry.style.display = ''; retry.textContent = 'RETRY';
    next.style.display = race && race.jang ? 'none' : ''; next.textContent = app.level < LEVEL_META.length - 1 ? 'NEXT LEVEL' : 'LEVELS'; next.disabled = false;   /* v831: no level after a Jang match */
    app.resMode = 'single';
  } else {
    retry.style.display = 'none';
    const host = app.room && app.room.hostId === app.myId;
    next.style.display = ''; next.textContent = host ? 'BACK TO LOBBY' : 'WAITING FOR HOST...'; next.disabled = !host;
    app.resMode = 'multi';
  }
  exitLock();
  show('results');
};
$('b-res-menu').onclick = () => { A.sfx.back(); leaveToTitle(); };
$('b-res-retry').onclick = () => { A.sfx.click(); if (race && race.jang) startJang(); else startSingle(app.level); };
$('b-res-next').onclick = () => {
  A.sfx.click();
  if (app.resMode === 'single') { if (app.level < LEVEL_META.length - 1) startSingle(app.level + 1); else { race && race.destroy(); race = null; openLevels(); } }
  else app.net.send({ t: 'again' });
};

/* v433: after a match everybody can go BACK TO THE SAME ROOM (same name, same teams, the host presses START again) instead of making a new room */
function backToRoom() {
  if (!app.room || !app.net) { leaveToTitle(); return; }
  if (race) { race.destroy(); race = null; }
  exitLock(); app.combat = true; renderLobby(); show('lobby'); voiceSync();
}
const startLater = (fn) => { const g = (app.loadGen = (app.loadGen | 0) + 1); requestAnimationFrame(() => setTimeout(() => { if (g === app.loadGen) fn(); }, 40)); };   // v445: a cancelled loading screen must not start the match afterwards
loadScreen.cancelFn = () => { app.loadGen = (app.loadGen | 0) + 1; leaveToTitle(); };   // v445: CANCEL on the loading screen: back to the title (leaves a team room if you were in one)
function leaveToTitle() {
  voiceStop(); cursorModeOff(false);
  if (race) { race.destroy(); race = null; }
  if (app.net && app.room) { app.net.send({ t: 'leave' }); }
  app.room = null; app.combat = false; exitLock();
  try { A.untrimJang(); if (Q.tinyAuto) { Q.tinyAuto = false; Q.low = false; applyGfx(); } } catch (e) { /* noop */ }   /* v628: back at the title the Jang-only iPhone settings end */
  stage.setTitle(); show('title'); A.initAudio(); A.startMusic(99);
}

// ---- team voice chat (v215): GTA rooms first. Mic is OFF until the player taps it. Buttons sit under the minimap, same place on every screen size.
let voice = null;
const vcEl = (() => { const d = document.createElement('div'); d.id = 'vc'; d.innerHTML = '<div id="vc-btns"><button id="vc-mic" aria-label="Microphone"></button><button id="vc-spk" aria-label="Speaker"></button></div><div id="vc-mode"></div><div id="vc-stat"></div><div id="vc-list"></div><div id="vc-msg"></div>'; document.body.appendChild(d); return d; })();
const SVG_MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>', SVG_SPK = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="w" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
$('vc-mic').innerHTML = SVG_MIC + '<i></i>'; $('vc-spk').innerHTML = SVG_SPK;
// who is on my voice channel: GTA = everybody in the room; JANG team room = the room IS the team (rooms never see each other). If players ever carry a team number, only the same team is connected.
/* v429: VOICE GROUPS: everybody without a team is the MAIN LOBBY group and hears only each other; a team hears only its own members (the server enforces it too) */
const voiceMates = () => { if (hallS && app.room) return app.room.players; const ps = app.room ? app.room.players : [], me = ps.find((p) => p.id === app.myId); const vw = app.vw; return ps.filter((p) => p.id === app.myId || me == null || (p.team == null ? null : p.team) === (me.team == null ? null : me.team) || (vw && ((vw.get(me.id) != null && vw.get(me.id) === p.team) || (vw.get(p.id) != null && vw.get(p.id) === me.team)))); };   /* v774: spectators hear the team they watch */
const voiceOn = () => !!(voice && app.room && voiceMates().length > 1);
function voiceSync() { if (!voice) return; if (!app.room) { voice.stopAll(); voiceUI(); return; } const on = voiceOn(); voice.setRoom(app.myId, voiceMates(), on); voiceUI(); }
function voiceStop() { if (voice) voice.stopAll(); voiceUI(); }
function voiceUI(speakOnly) {
  if (!voice) return; const on = voiceOn() || (document.body.classList.contains('in-lobby') && !!app.room);   // v284: in the lobby the buttons are there even before a friend joins
  if (document.body.classList.contains('vc-on') !== on) document.body.classList.toggle('vc-on', on);
  if (!on) return;
  if (document.body.classList.contains('in-lobby') && !voice.ptt) voice.setPtt(true, false);   /* v429: the lobby is push to talk only (up to 16 people: no open mics, no echo) */
  $('vc-mic').classList.toggle('held', voice.held); $('vc-mic').classList.toggle('pt', !!(voice.ptt && window.phMicTap())); $('vc-mode').textContent = voice.ptt ? (window.phMicTap() ? (document.body.classList.contains('touch') ? 'MIC · tap: yellow = talking, tap again: stop' : 'MIC · click or press T: yellow = talking, again: stop') : document.body.classList.contains('touch') ? 'PUSH TO TALK · hold the mic' : 'PUSH TO TALK · hold T') : (voice.aec ? 'VOICE-ACTIVATED MIC · tap to change' : 'OPEN MIC · tap to change'); $('vc-mode').classList.toggle('ptt', voice.ptt); $('vc-mic').classList.toggle('on', voice.want); $('vc-mic').classList.toggle('talk', voice.speaking.has(voice.me)); $('vc-spk').classList.toggle('off', !voice.spk);
  { /* v438: one line that says what the voice is doing, so a silent connection can be diagnosed from a screenshot */
    const ms = voiceMates().filter((p) => p.id !== app.myId), relay = (voice.ice || []).some((x) => /turn/i.test(JSON.stringify(x.urls)));
    const one = (p) => { const o = voice.peers.get(p.id), st = o ? o.pc.connectionState : 'new', nm = String(p.name).replace(/[<>&"]/g, '').slice(0, 9), dg = o ? ' [' + o.pc.iceConnectionState.slice(0, 5) + ' h' + o.cand.h + ' s' + o.cand.s + ' r' + o.cand.r + (o.err ? ' E' + o.err : '') + ']' : ' [no link yet]'; return st === 'connected' ? '\u2713 ' + nm : st === 'failed' || st === 'closed' || st === 'disconnected' ? '\u2717 ' + nm + ' no link' + dg : '\u2026 ' + nm + dg; };   /* v439: h/s/r = how many direct / STUN / relay routes were found; E401 = the relay refused the login */
    const t = !ms.length ? 'Waiting for a teammate' : ms.slice(0, 3).map(one).join('  ') + (ms.length > 3 ? ' +' + (ms.length - 3) : '') + (relay ? '' : '  \u00b7 no relay'), el = $('vc-stat'); if (el.textContent !== t) el.textContent = t; }
  const msg = voice.err || (voice._needTap ? 'Tap here to hear teammates' : ''); const me = $('vc-msg'); if (me.textContent !== msg) me.textContent = msg; me.style.display = msg ? 'block' : 'none';
  const list = $('vc-list'), rows = voiceMates().filter((p) => p.id !== app.myId);
  const key = rows.map((p) => p.id + ':' + (voice.peers.has(p.id) && voice.peers.get(p.id).pc.connectionState) + ':' + (voice.muted.has(p.id) ? 1 : 0)).join('|');
  if (!speakOnly && list.dataset.k !== key) { list.dataset.k = key; list.innerHTML = rows.map((p) => { const st = voice.peers.has(p.id) ? voice.peers.get(p.id).pc.connectionState : 'new'; return `<div class="vr${voice.muted.has(p.id) ? ' mu' : ''}" data-id="${p.id}"><span class="vd ${st === 'connected' ? 'ok' : st === 'failed' ? 'bad' : ''}"></span><em>${String(p.name).replace(/[<>&"]/g, '').slice(0, 12)}</em></div>`; }).join(''); }
  for (const r of list.children) r.classList.toggle('talk', voice.speaking.has(+r.dataset.id));
  document.querySelectorAll('.vlt[data-vid]').forEach((el) => el.classList.toggle('talk', voice.speaking.has(+el.dataset.vid)));   // v430: the light next to a name blinks while that player talks
}
// act on touchend itself (like the game's other buttons): a finger always answers, the synthesized click is dropped so it cannot fire twice
const vcTap = (el, fn) => { let lt = 0; el.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); lt = Date.now(); fn(e); }, { passive: false }); el.addEventListener('click', (e) => { e.stopPropagation(); if (Date.now() - lt < 700) return; fn(e); }); };
// v386 PUSH TO TALK (PUBG style): the mic line is open ONLY while Y (laptop) or the mic button (phone) is held; tap the grey label to switch to open mic and back
vcTap($('vc-mode'), () => { if (!voice || document.body.classList.contains('in-lobby')) return; A.sfx.click(); voice.setPtt(!voice.ptt); voiceUI(); });
/* v850: OPTIONAL tap-to-toggle mic (Settings > Sound > TAP-TO-TALK MIC). Default stays HOLD to talk. GREEN = ready, tap / click / T once = YELLOW live, again = off. */
window.phMicTap = () => { try { return localStorage.getItem('ph_mictap') === '1'; } catch (e) { return false; } };
window.phMicToggle = () => {
  if (!voice || !voice.ptt) return false; const nw = performance.now(); if (nw - (voice._mtT || 0) < 280) return true; voice._mtT = nw; const mic = $('vc-mic');
  if (voice.held) { voice.setHeld(false); A.sfx.click(); voiceUI(); return true; }
  if (!voice.want) { mic.classList.add('wait'); voice.setMic(true).then((ok) => { mic.classList.remove('wait'); if (!ok && !voice.want) voice.setHeld(false); voiceUI(); }).catch(() => { mic.classList.remove('wait'); voice.setHeld(false); voiceUI(); }); }
  voice.resumeAudio(); voice.setHeld(true); A.sfx.click(); voiceUI(); return true;
};
{ const mic = $('vc-mic'); const down = (e) => { if (!voice || !voice.ptt) return; e.preventDefault(); e.stopPropagation(); if (window.phMicTap()) { window.phMicToggle(); return; } if (!voice.want) { mic.classList.add('wait'); voice.setMic(true).then(() => { mic.classList.remove('wait'); voiceUI(); }); } voice.setHeld(true); voiceUI(); }; const up = () => { if (window.phMicTap()) return; if (voice && voice.held) { voice.setHeld(false); voiceUI(); } };
  mic.addEventListener('touchstart', down, { passive: false }); mic.addEventListener('mousedown', down); mic.addEventListener('touchend', up); mic.addEventListener('touchcancel', up); mic.addEventListener('pointerup', up); mic.addEventListener('pointercancel', up);   /* v439 iPhone: the tap helper below swallows the finger-lift before it reaches the window, so the mic stayed yellow (held) forever: the button now listens to the lift itself */ window.addEventListener('touchend', up); window.addEventListener('touchcancel', up); window.addEventListener('mouseup', up); window.addEventListener('blur', up); }
vcTap($('vc-mic'), async () => {
  if (voice && voice.ptt) return;   // in push-to-talk the mic button is a hold button (handled above); T arms / disarms the mic
  if (!voice) return; A.sfx.click(); voice.resumeAudio(); if (voice._tapBusy) return; voice._tapBusy = true; setTimeout(() => { voice._tapBusy = false; }, 350);
  const want = !voice.want; $('vc-mic').classList.toggle('wait', want);   // pulses while the phone asks for the microphone
  const ok = await voice.setMic(want); $('vc-mic').classList.remove('wait'); voiceUI();
  if (want && !ok && voice.err) gtoast(voice.err);
});
vcTap($('vc-stat'), () => { if (!voice) return; A.sfx.click(); voice.reset(); voiceSync(); });   // v439: tap the status line to rebuild the voice links
vcTap($('vc-spk'), () => { if (!voice) return; A.sfx.click(); voice.resumeAudio(); voice.setSpk(!voice.spk); voiceUI(); });
vcTap($('vc-msg'), () => { if (voice) { voice.resumeAudio(); voiceUI(); } });
vcTap($('vc-list'), (e) => { const r = e.target.closest && e.target.closest('.vr'); if (r && voice) { voice.resumeAudio(); voice.toggleMute(+r.dataset.id); } });
window.phVoiceUI = () => { try { voiceUI(); } catch (e) { /* voice not ready */ } };   // v380: the combat scene re-checks the team mic / speaker buttons when the plane ride, the fall and the landing start
setInterval(() => { if (document.body.classList.contains('in-race') && document.body.classList.contains('jang-mode')) window.phVoiceUI(); }, 1000);   // v380: and once a second during a Jang match: the buttons are there in the plane and while falling too
for (const ev of ['touchstart', 'pointerdown', 'mousedown']) vcEl.addEventListener(ev, (e) => e.stopPropagation());   // taps on the voice buttons never turn the camera or fire
for (const ev of ['touchend', 'click', 'keydown']) document.addEventListener(ev, () => { if (voice && voice._needTap) { voice.resumeAudio(); voiceUI(); } }, { capture: true, passive: true });   // any tap after the browser blocked the sound starts it
document.addEventListener('visibilitychange', () => { if (voice) voice.visibility(document.hidden); });   // v216: the mic stays ON (button too) when you switch apps; it is only paused while the page is hidden

// ---- multiplayer
async function ensureNet() {
  if (app.net && app.net.connected) return app.net;
  const net = new Net();
  net.on('joined', (m) => { app.myId = m.id; if (m.tok) app.tok = m.tok; });   // v806: the secret that lets this player come back after a dropped connection
  net.on('resumed', (m) => { app.resumedAt = Date.now(); });
  net.on('resume_fail', () => { app.resumeFail = true; });
  net.on('cinit', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.shared && cs.sim && cs.sim.onInit) cs.sim.onInit(m); });
  net.on('cb', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.shared && cs.sim && cs.sim.applyBots) { cs.sim.applyBots(m.b); if (cs.sim.applySv) cs.sim.applySv(m.sv); if (m.nt) cs.sim.srvN = [m.na | 0, m.nt | 0]; if (m.an && cs.sim.applyAnimals) cs.sim.applyAnimals(m.an); if (m.st !== undefined) { cs.sim.srvT = m.st; cs.sim.srvAt = performance.now(); } } });
  net.on('ce', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.shared && cs.sim && cs.sim.onEvents) cs.sim.onEvents(m.e); });
  net.on('cfr', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.shared) cs.onFlareReply(m); });   /* v727: the server's answer to my flare shot */
  net.on('oil', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.oil && cs.shared) cs.oil.onNet(m); });   /* v681: a teammate / an enemy poured, lit or put down a petrol can */
  net.on('gas', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.gas && cs.shared) cs.gas.onNet(m); });   /* v680: a teammate / an enemy put down or blew up a gas cylinder */
  net.on('cpv', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.hurtPv) cs.hurtPv(m); });
  net.on('cres', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onRes) cs.onRes(m); });
  net.on('cwin', () => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onWin) cs.onWin(); });
  net.on('kf', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onKf) cs.onKf(m); });   /* v726: the PUBG kill feed line of a player's death */
  net.on('cpk', () => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onKillCredit) cs.onKillCredit(); });
  net.on('spwb', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onWatchers) cs.onWatchers(m); });   // v716: who is watching me
  net.on('jr', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onRevive) cs.onRevive(m); });
  net.on('cpin', (m) => { if (race && race.jang && race.jangTeam && race.onPin) race.onPin(m); });
  net.on('jf', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onMateShot) cs.onMateShot(m); });
  net.on('jt', (m) => { const cs = race && race.mission && race.mission.cs; if (cs && cs.onMate) cs.onMate(m); });
  net.on('emote', (m) => { emoteClip(m.g).catch(() => {}).then(() => { stage.emotes = stage.emotes || {}; const e = { g: m.g, until: stage.t + emoteLen(m.g) }; if (m.id === undefined) { stage.emotes[m.char | 0] = e; return; } const who = (stage.lobby || []).find((q) => q.id === m.id); if (!who) return; stage.emotes[who.char | 0] = e; stage.emotesId = stage.emotesId || {}; stage.emotesId[m.id] = e; }); });   /* v672: by player id too, so two players in the same soldier skin each gesture on their own */
  net.on('lchat', (m) => { lobbyChatAdd(m); if (hallS && hallS.api) hallS.api.chat(m); });
  net.on('hall', onHall); net.on('hp', (m) => { if (hallS && hallS.api) hallS.api.onPos(m); }); net.on('hs', (m) => { if (hallS && hallS.api) hallS.api.setCount(m.r | 0, m.n | 0); });
  net.on('lobby', onLobby);
  net.on('vc', (m) => { if (voice) voice.onSignal(m); });
  net.on('vw', (m) => { if (!app.vw) app.vw = new Map(); if (m.tm == null) app.vw.delete(m.id | 0); else app.vw.set(m.id | 0, m.tm | 0); try { voiceSync(); } catch (e) { /* noop */ } });   // v774
  net.on('err', (m) => {
    { const st = $('mp-status'); st.textContent = m.exists ? '' : m.msg; st.classList.toggle('warn', !m.exists && !!m.msg); }
    stopJoin(); if (m.exists) { askRoomExists(m); return; } if (m.live) { askSpectate(); return; } gtoast(m.msg);   /* v716: a running match: offer SPECTATE ONLY */   // no auto-retry: you can only join a room that already exists
  });
  net.on('rooms', (m) => setJoinAvail(m.n | 0, m.l));
  net.on('go', onGo);
  net.on('s', (m) => { if (race && race.multi) { let r = race.remotes.get(m.id); if (!r && app.room) { const pl = app.room.players.find((q) => q.id === m.id); if (pl && m.id !== app.myId) { race.addRemote(pl); r = race.remotes.get(m.id); } } if (r) r.push(m); } });
  net.on('fin', (m) => { if (race && race.multi) race.onFin(m); });
  net.on('bat', (m) => { if (race && race.multi) race.onBat(m); });
  net.on('carpark', (m) => { if (race && (race.multi || race.jangTeam)) race.onCars({ [m.c]: m }); });
  net.on('cars', (m) => { if (race && (race.multi || race.jangTeam)) race.onCars(m.cars); else app.pendingCars = m.cars; });
  net.on('shove', (m) => { if (race && race.multi) race.onShove(m); });
  net.on('ph', (m) => { if (race && race.multi) race.onCopHit(m); });
  net.on('jack', (m) => { if (race && race.multi) race.onJack(m); });
  for (const t of ['pd', 'tf']) net.on(t, (m) => { if (race && race.multi && race.peds) race.onWorld({ ...m, t }); });
  net.on('ev', (m) => { if (race && race.multi) race.onEvent(m); });
  net.on('fx', (m) => { if (race && race.multi) race.onFx(m); });
  net.on('gr', (m) => { if (race && (race.multi || (race.jang && race.jangTeam))) race.onGrenade(m); });   // v603: TEAM UP Jang is NOT 'multi' (it is a solo Race with a jangTeam), so thrown grenades / molotovs / smokes never reached anybody
  net.on('pc', (m) => { if (race && race.multi && race.meta.city) race.onCops(m); });
  net.on('m_busy', (m) => { if (race && race.multi) race.busy = new Set(m.ids || []); });
  net.on('ph', (m) => { if (race && race.multi) race.onPedHit(m); });
  net.on('end', (m) => { if (race && race.multi) race.onEnd(m); });
  for (const t of ['m_lobby', 'm_go', 'm_run', 'm_st', 'm_end', 'm_idle', 'm_th', 'm_sn', 'm_zb', 'm_ev']) net.on(t, (m) => { if (race && race.multi && race.mission) race.mission.onMsg(m); });
  net.on('left', (m) => { if (race && race.multi) race.removeRemote(m.id); else if (race && race.jangTeam && race.mission && race.mission.cs && race.mission.cs.dropMate) race.mission.cs.dropMate(m.id); });   // v667: Jang team-up: the one who left is removed from the world
  // v224: the phone screen must not switch itself off while playing (a locked iPhone freezes the page and drops the connection): Screen Wake Lock, taken again after every return to the tab
  { let wake = null; const take = async () => { try { if (navigator.wakeLock && race && !wake && !document.hidden) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { wake = null; } };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) take(); });
    setInterval(() => { if (race) take(); else if (wake) { try { wake.release(); } catch { /* noop */ } wake = null; } }, 3000); }
  net.on('close', () => { crashEv('ws-close', (race ? (race.jang ? 'in a Jang match' : 'in a match') : app.screen) + ' code ' + (net.lastClose ? net.lastClose.code : '?')); voiceStop();
    /* v772 AUTO-REJOIN: an iPhone drops the connection whenever Safari goes to the background (sending the room code on WhatsApp...) and every server update drops everybody. While the player is only in the team / lobby screen the game now reconnects by itself and joins the SAME room again (8 tries) instead of throwing him to the main menu. */
    /* v806 RESUME IN A RUNNING MATCH: laptop sleep / Wi-Fi change / iPhone background / server update used to throw the player out of a running Jang match.  Now the server keeps his place 75 s; the game reconnects by itself (a new socket, same id + secret) and the match goes on. */
    if (app.rejoining && race && (race.jang || race.multi)) return;   // a retry socket dropped again: the reconnect loop below keeps going
    if (race && (race.jang || race.multi) && app.room && app.tok && app.myId != null && !app.rejoining) {   // v881: Punjabi GTA online too
      app.rejoining = true; app.resumeFail = false; const t0 = Date.now(), rc = race; gtoast('Connection lost - reconnecting...');
      (async () => { let ok = false;
        for (let i = 0; i < 14 && !ok && !app.resumeFail && race === rc; i++) {
          await new Promise((r) => setTimeout(r, i ? 2500 : 600));
          try { const n = app.net; if (!n) throw new Error('no net'); await n.connect(); app.resumedAt = 0; n.send({ t: 'resume', id: app.myId, tok: app.tok });
            for (let k = 0; k < 24 && !app.resumedAt && !app.resumeFail; k++) await new Promise((r) => setTimeout(r, 150));
            ok = !!app.resumedAt; } catch (e) { /* offline: retry */ }
        }
        app.rejoining = false;
        if (ok && race === rc) { gtoast('Reconnected - back in the match'); crashEv('ws-resumed', Math.round((Date.now() - t0) / 1000) + 's'); return; }
        if (race !== rc) return;
        gtoast('Disconnected from server'); race.destroy(); race = null; app.room = null; exitLock(); stage.setTitle(); show('title'); })();
      return; }
    const inLobby = !race && app.room && (app.screen === 'lobby' || app.screen === 'mp') && !app.rejoining;
    if (inLobby) { const wasHost = app.room.hostId === app.myId; app.rejoining = true; const t0 = Date.now(); gtoast('Connection lost - reconnecting...');
      (async () => { let ok = false; for (let i = 0; i < 8 && !ok; i++) { await new Promise((r) => setTimeout(r, i ? 2500 : 700)); try { await mpAction(wasHost && i % 2 === 1 ? 'create' : 'join', false); } catch (e) { /* retry */ } await new Promise((r) => setTimeout(r, 1800)); ok = (app.lobbyAt || 0) > t0; }
        app.rejoining = false; if (ok) { gtoast('Reconnected'); return; }
        gtoast('Disconnected from server'); app.room = null; exitLock(); stage.setTitle(); show('title'); })();
      return; }
    gtoast('Disconnected from server'); if (race) { race.destroy(); race = null; } app.room = null; exitLock(); stage.setTitle(); show('title'); });
  await net.connect();
  app.net = net; voice = new Voice(net); voice.onChange = voiceUI;
  return net;
}
// JOIN ROOM is only available while a room exists: ask the server every 2 s while the multiplayer screen is open
let roomPoll = null;
function setJoinAvail(n, list) {
  const b = $('b-join'); if (!b) return; b.disabled = false; b.classList.remove('off');   // always tappable: the server answers with a clear message when the named room does not exist yet
  const sm = b.querySelector('small'); if (sm) sm.textContent = n > 0 ? 'Rooms open now - tap a name below or type it' : 'Type the same room name as the host';
  const box = $('mp-rooms'); if (box) { box.textContent = ''; if (list && list.length) { box.append('Open rooms: '); for (const c of list) { const a = document.createElement('button'); a.className = 'btn small blue'; a.style.margin = '0 4px 4px 0'; a.textContent = c; a.onclick = () => { $('mp-room').value = c; }; box.appendChild(a); } } }
}
const roomName = () => { const v = ($('mp-room').value || '').trim(); try { localStorage.setItem('ph_room', v); } catch { /* noop */ } return v; };
async function startRoomPoll() {
  if (roomPoll) { clearInterval(roomPoll); roomPoll = null; }
  setJoinAvail(0);
  { const inp = $('mp-room'); if (inp && !inp.value) { let v = new URLSearchParams(location.search).get('room') || ''; if (!v) try { v = localStorage.getItem('ph_room') || ''; } catch { /* noop */ } inp.value = v; } }
  try {
    const net = await ensureNet();
    const q = () => { if (app.screen !== 'mp' || app.room || !net.connected) { if (app.screen !== 'mp') { clearInterval(roomPoll); roomPoll = null; } return; } net.send({ t: 'rooms', combat: !!app.combat }); };
    q(); roomPoll = setInterval(q, 2000);
  } catch (e) { $('mp-status').textContent = 'Could not connect to the game server.'; }
}
function openMp() { $('mp-status').textContent = ''; { const md = $('mp-dsel'); if (md) { md.style.display = app.combat ? '' : 'none'; md.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.d === (OPT.diff || 'medium'))); } }   /* v656: every player sees the bot difficulty before creating / joining a TEAM UP room (it counts when he is the host) */ stage.setTitle(app.char); show('mp'); startRoomPoll(); }
/* v716: the room has a running match: the player may only WATCH it (he cannot play in a match that has started) */
function askSpectate() {
  let o = document.getElementById('spec-ask'); if (o) o.remove();
  o = document.createElement('div'); o.id = 'spec-ask'; o.style.cssText = 'position:fixed;inset:0;z-index:100001;display:grid;place-items:center;background:rgba(5,8,14,.72);font:600 16px/1.45 system-ui,sans-serif;color:#fff;text-align:center;padding:16px';
  o.innerHTML = '<div style="max-width:420px;background:#141a26;border:2px solid #4b6cb7;border-radius:16px;padding:18px 20px"><div style="font:800 20px system-ui;margin-bottom:6px">THAT MATCH HAS ALREADY STARTED</div><div style="opacity:.9;margin-bottom:14px">You cannot play in it any more, but you can join the room as a <b>SPECTATOR</b> and watch any player.</div><div style="display:flex;gap:12px;justify-content:center"><button id="spec-ask-y" type="button" style="font:800 14px system-ui;letter-spacing:1.5px;padding:12px 18px;border:0;border-radius:10px;background:#1f6feb;color:#fff;cursor:pointer">SPECTATE ONLY</button><button id="spec-ask-n" type="button" style="font:800 14px system-ui;letter-spacing:1.5px;padding:12px 18px;border:1px solid #fff6;border-radius:10px;background:transparent;color:#fff;cursor:pointer">CANCEL</button></div></div>';
  document.body.appendChild(o);
  const close = () => { try { o.remove(); } catch (e) { /* noop */ } };
  o.querySelector('#spec-ask-n').onclick = close; o.querySelector('#spec-ask-y').onclick = () => { close(); A.sfx.click(); mpAction(app.lastMp || 'join', true); };
}
/* v724 ROOM NAME TAKEN: somebody already created a room with the name the player typed: a clear card (large text, light background) with two choices - JOIN that room or CREATE a new one with another name (the server no longer joins silently) */
function askRoomExists(m) {
  const esc = (t) => String(t == null ? '' : t).replace(/[<>&"']/g, ''); let o = document.getElementById('room-ask'); if (o) o.remove();
  o = document.createElement('div'); o.id = 'room-ask';
  o.innerHTML = '<div class="ra-card" role="alertdialog" aria-modal="true"><div class="ra-ic">!</div><h3>ROOM NAME ALREADY TAKEN</h3><p>A room called <b>' + esc(m.room) + '</b> already exists' + (m.n ? ' (' + (m.n | 0) + (m.cap ? '/' + (m.cap | 0) : '') + ' player' + (m.n === 1 ? '' : 's') + (m.host ? ', host ' + esc(m.host) : '') + ')' : '') + '.<br>Join that room, or create a new room with a different name.</p><div class="ra-btns"><button id="ra-join" class="ra-b ra-j" type="button">JOIN THIS ROOM</button><button id="ra-new" class="ra-b ra-n" type="button">CREATE NEW ROOM</button></div></div>';
  document.body.appendChild(o);
  const close = () => { try { o.remove(); } catch (e) { /* noop */ } };
  o.querySelector('#ra-join').onclick = () => { close(); A.sfx.click(); mpAction('join'); };
  o.querySelector('#ra-new').onclick = () => { close(); A.sfx.click(); const inp = $('mp-room'); if (inp) { const base = String(m.room || inp.value || '').replace(/[-_ ]?\d+$/, ''); inp.value = (base + '2').slice(0, 20); needField(inp, 'Type a different room name, then tap CREATE ROOM'); try { inp.select(); } catch (e) { /* noop */ } } };
  try { o.querySelector('#ra-join').focus(); } catch (e) { /* noop */ }
}
let joinTimer = null;
function stopJoin() { if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; } }
async function mpAction(kind, spec) {
  A.initAudio(); app.lastMp = kind; if (!($('mp-room').value || '').trim()) { needField($('mp-room'), 'Enter a room name (the same name for everybody)'); return; } stopJoin();
  const st = $('mp-status'); st.textContent = 'Connecting...'; st.classList.remove('warn');
  try {
    const net = await ensureNet();
    if (kind === 'create') net.send({ t: 'create', name: app.name, char: app.char, skin: app.skin, zom: app.zom, room: roomName(), combat: !!app.combat, map: MAPID, spec: spec ? 1 : 0 });
    else net.send({ t: 'join', name: app.name, char: app.char, skin: app.skin, zom: app.zom, room: roomName(), combat: !!app.combat, map: MAPID, spec: spec ? 1 : 0 });   // same room NAME -> same room (v638: and the same MAP: a team-up room plays the map its creator chose)
    st.textContent = kind === 'create' ? '' : 'Looking for a room...';
  } catch (e) { st.textContent = 'Could not connect to the game server. Is it running?'; gtoast('Could not connect to the game server'); }
}
function onLobby(m) {
  if (app.vw && app.vw.size && m.phase !== 'race' && m.phase !== 'countdown') app.vw.clear();   // v774
  app.lobbyAt = Date.now(); stopJoin();
  const first = !app.room;
  const prev = app.room; app.room = m;
  { const tm = new Map(); for (const t of (m.teams || [])) for (const id of (t.ids || [])) tm.set(id, t.id); for (const q of m.players) q.team = tm.has(q.id) ? tm.get(q.id) : null; }   /* v664 VOICE FIX: the lobby message lists the teams separately and the players carry no team, so voiceMates() thought everybody was ONE group while the server (v429) only relays voice inside a group: as soon as a team was made the connect messages between different groups were thrown away, the connections stayed stuck on 'new' and nobody heard anybody. Every player now carries his team id (null = main lobby). */
  voiceSync();
  if (race && race.multi) { // someone joined / left mid-session: just refresh the room data
    if (app.resumedAt && Date.now() - app.resumedAt < 3000) for (const id of [...race.remotes.keys()]) if (!m.players.some((q) => q.id === id)) race.removeRemote(id);   // v881: back after a drop: who left meanwhile
    for (const p of m.players) if (p.id !== app.myId && !race.remotes.has(p.id) && (m.phase === 'race' || m.phase === 'countdown')) race.addRemote(p);
    if (m.phase === 'lobby' && app.screen !== 'lobby') { race.destroy(); race = null; exitLock(); renderLobby(); show('lobby'); A.startMusic(99); }
    else if (app.screen === 'results') { const host = m.hostId === app.myId; if (app.resMode === 'multi') { $('b-res-next').textContent = host ? 'BACK TO LOBBY' : 'WAITING FOR HOST...'; $('b-res-next').disabled = !host; } }
    return;
  }
  if ((first || app.screen === 'mp' || app.screen === 'profile' || app.screen === 'title') && (m.phase === 'lobby' || m.phase === 'results')) { show('lobby'); A.startMusic(99); }
  if (prev && m.players.length > prev.players.length) A.sfx.join();
  renderLobby();
}
// v274 PUBG custom room: up to 4 teams of 2-4, a team name, JOIN / LEAVE, the leader's FILL switch; each team flies in its own plane
function renderTeams(m) {
  const box = $('lobby-teams'), bar = $('lobby-tbar'); if (!box) return; const on = !!m.combat; box.style.display = on ? 'block' : 'none'; bar.style.display = on && (m.teams || []).length < 4 ? 'flex' : 'none'; bar.style.gap = '6px'; if (!on) return;
  const me = app.myId, esc = (t) => String(t).replace(/[<>&]/g, ''), mine = (m.teams || []).find((t) => t.ids.includes(me)), byId = new Map(m.players.map((p) => [p.id, p])); box.innerHTML = '';
  const COL = ['#ffd23f', '#5bd2ff', '#ff6a8d', '#7dff8a'];
  if ((m.teams || []).length >= 2) {   /* v714 FRIENDLY MODE switch (only when two teams exist): the host taps it, everybody sees it */
    const fb = document.createElement('div'), host = m.hostId === me; fb.className = 'fbar'; fb.style.cssText = 'border:2px solid ' + (m.friendly ? '#4ee05a' : '#888') + ';border-radius:12px;padding:3px 8px;margin:0 0 5px;background:rgba(0,0,0,.35);display:flex;align-items:center;gap:6px;font-weight:800;font-size:12px';
    fb.innerHTML = '<span>\u{1F91D} FRIENDLY MODE</span><small style="font-weight:600;opacity:.85">' + (m.friendly ? 'ON \u00b7 3 lives' : 'OFF \u00b7 1 life') + '</small><span style="flex:1"></span>' + (host ? '<button class="btn small ' + (m.friendly ? 'green' : 'grey') + '" data-a="friendly">' + (m.friendly ? 'ON' : 'OFF') + '</button>' : '<small>' + (m.friendly ? 'ON' : 'OFF') + ' (host)</small>'); box.appendChild(fb);
  }
  /* v861 FOUR TEAMS FIT: my team is FIRST and fully open (members, FILL / INTELLIDROID / LEAVE); every other team is ONE slim row (colour bar, name, n/4, the members' names, JOIN) when there are 3+ teams or the screen is short, so 4 teams are visible together instead of a long scroll (PUBG / Discord style). */
  const compactAll = (m.teams || []).length >= 3 || innerHeight < 560;
  (m.teams || []).map((t, i) => ({ t, i })).sort((x, y) => (x.t === mine ? -1 : 0) - (y.t === mine ? -1 : 0)).forEach(({ t, i }) => {
    const d = document.createElement('div'), col = COL[i % 4], cnt = t.ids.length + (t.droid ? 1 : 0);
    if (compactAll && mine !== t) {
      const nm = t.ids.map((id) => byId.get(id)).filter(Boolean).map((p) => esc(p.name)).concat(t.droid ? ['INTELLIDROID'] : []).join(' \u00b7 ') || 'empty';
      d.className = 'trow'; d.style.cssText = 'border-color:' + col + ';box-shadow:inset 5px 0 0 ' + col;
      d.innerHTML = '<span class="tn" style="color:' + col + '">' + esc(t.name) + '</span><small class="tc">' + cnt + '/4</small><span class="tl">' + nm + '</span>' + (t.droid ? '<small>1 + DROID</small>' : t.ids.length < 4 ? '<button class="btn small pink" data-a="join" data-t="' + t.id + '">JOIN</button>' : '<small>FULL</small>');
      box.appendChild(d); return;
    }
    d.style.cssText = 'border:2px solid ' + col + ';border-radius:14px;padding:6px 8px;margin:0 0 6px;background:rgba(0,0,0,.35)';
    let h = '<div style="display:flex;align-items:center;gap:6px;font-weight:800"><span style="color:' + col + '">' + esc(t.name) + '</span><small>' + cnt + '/4</small><span style="flex:1"></span>';
    if (mine === t) { if (t.leader === me && (t.droid || (m.players.length >= 2 && t.ids.length === 1))) h += '<button class="btn small ' + (t.droid ? 'green' : 'grey') + '" data-a="droid">INTELLIDROID ' + (t.droid ? 'ON' : 'OFF') + '</button>'; if (t.leader === me) h += '<button class="btn small ' + (t.fill ? 'green' : 'grey') + '" data-a="fill">FILL ' + (t.fill ? 'ON' : 'OFF') + '</button>'; h += '<button class="btn small grey" data-a="leave">LEAVE</button>'; }
    else if (t.droid) h += '<small>1 + DROID</small>'; else if (t.ids.length < 4) h += '<button class="btn small pink" data-a="join" data-t="' + t.id + '">JOIN</button>'; else h += '<small>FULL</small>';
    h += '</div>';
    h += '<div class="tmem">'; for (let k = 0; k < 4; k++) { const p = byId.get(t.ids[k]); if (!p && t.droid && k === t.ids.length) { h += '<div class="slot"><i style="background:#a03a4a"></i><span>INTELLIDROID \u{1F916}</span></div>'; continue; } h += '<div class="slot' + (p ? '' : ' empty') + '">' + (p ? '<b class="vlt" data-vid="' + p.id + '"></b><span>' + esc(p.name) + '</span>' + (p.id === t.leader ? '<span>\u{1F451}</span>' : '') + (p.id === me ? '<span class="you">YOU</span>' : '') : '<i style="background:#888"></i><span>Empty</span>') + '</div>'; } h += '</div>';
    d.innerHTML = h; box.appendChild(d);
  });
  { const sc = $('lobby-scroll'); if (sc) { const hint = () => sc.classList.toggle('more', sc.scrollTop + sc.clientHeight < sc.scrollHeight - 6); if (!sc._mh) { sc._mh = 1; sc.addEventListener('scroll', hint, { passive: true }); window.addEventListener('resize', hint); } hint(); setTimeout(hint, 300); } }   /* v861: bottom glow while more team rows are hidden below */
  box.onclick = (e) => { const b = e.target.closest && e.target.closest('button[data-a]'); if (!b) return; A.sfx.click(); const a = b.dataset.a; if (a === 'join') app.net.send({ t: 'tjoin', team: +b.dataset.t }); else if (a === 'leave') app.net.send({ t: 'tleave' }); else if (a === 'friendly') app.net.send({ t: 'tfriendly', on: !m.friendly }); else if (a === 'droid') { const t = (m.teams || []).find((q) => q.leader === me); app.net.send({ t: 'tdroid', on: !(t && t.droid) }); } else if (a === 'fill') { const t = (m.teams || []).find((q) => q.leader === me); app.net.send({ t: 'tfill', on: !(t && t.fill) }); } };
  { const bd = $('b-tdroid'), mt = (m.teams || []).find((t) => t.ids.includes(me)); if (bd) { bd.style.display = m.players.length >= 2 && !(mt && mt.droid) ? 'block' : 'none'; bd.onclick = () => { A.sfx.click(); app.net.send({ t: 'tsolo' }); }; } }   // v511: one tap = my own team + my own INTELLIDROID
  $('b-tcreate').onclick = () => { A.sfx.click(); const n = $('lobby-tname').value.trim(); if (!n) { needField($('lobby-tname'), 'Enter a team name, then tap CREATE TEAM'); return; } app.net.send({ t: 'tcreate', name: n }); $('lobby-tname').value = ''; };
}
/* v672 MAIN LOBBY CHAT: text only, everybody in the room (any team) while the room is in the lobby; the server drops it once a match starts */
const lchat = { n: 0, room: null, init: false };
function lobbyChatPlace() { const box = $('lchat'), d = $('lobby-dock'); if (!box || !d) return; const r = d.getBoundingClientRect(); box.style.top = Math.round(Math.max(r.bottom, 40) + 6) + 'px';
  if (window.innerHeight < 460) { const bl = document.querySelectorAll('#s-lobby .lobby-bottom .lobby-block'); if (bl.length > 1) { const L0 = bl[0].getBoundingClientRect().right + 8, R0 = bl[bl.length - 1].getBoundingClientRect().left - 8, w = Math.max(190, Math.min(300, R0 - L0)); box.style.width = w + 'px'; box.style.left = Math.round(L0 + Math.max(0, (R0 - L0 - w) / 2)) + 'px'; box.style.right = 'auto'; box.style.transform = 'none'; return; } }
  box.style.left = box.style.right = box.style.width = box.style.transform = '';
  if (!document.body.classList.contains('touch')) { const bl = document.querySelectorAll('#s-lobby .lobby-bottom .lobby-block'); if (bl.length) { const t0 = bl[bl.length - 1].getBoundingClientRect().top, y0 = parseFloat(box.style.top) || 60; box.style.setProperty('--lchl', Math.round(Math.max(70, Math.min(420, t0 - y0 - 62))) + 'px'); } } }   /* v857: laptops: the chat log is as tall as the free space above the START / BOT DIFFICULTY panel (never over it) */   /* v675: on a phone the chat opens in the free middle between the players box and the start box, so it never covers a button */
function lobbyChatInit() {
  if (lchat.init) return; const t = $('lchat-t'), i = $('lchat-i'), sb = $('lchat-s'), box = $('lchat'); if (!t || !i || !sb || !box) return; lchat.init = true;
  const open = (on) => { box.classList.toggle('open', on); if (on) { lchat.n = 0; $('lchat-n').style.display = 'none'; const l = $('lchat-log'); l.scrollTop = l.scrollHeight; } };
  t.addEventListener('click', () => { A.initAudio(); lobbyChatPlace(); open(!box.classList.contains('open')); }); window.addEventListener('resize', lobbyChatPlace);
  const send = () => { const x = i.value.replace(/\s+/g, ' ').trim(); if (!x || !app.net || !app.net.connected) return; app.net.send({ t: 'lchat', x: x.slice(0, 120) }); i.value = ''; };
  sb.addEventListener('click', send); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Enter') { e.preventDefault(); send(); } });
  i.addEventListener('keyup', (e) => e.stopPropagation()); if (innerWidth >= 1100 && innerHeight >= 600) box.classList.add('open');
}
function lobbyChatAdd(m) {
  lobbyChatInit(); const log = $('lchat-log'); if (!log) return; const row = document.createElement('div'); if (m.id === app.myId) row.className = 'me';
  const pl = app.room && app.room.players.find((p) => p.id === m.id), tm = app.room && (app.room.teams || []).find((q) => (q.ids || []).includes(m.id)), b = document.createElement('b'), tx = document.createElement('span');
  b.textContent = String(m.nm || (pl && pl.name) || '?').slice(0, 14); tx.textContent = ': ' + String(m.x || '').slice(0, 120); row.appendChild(b);
  if (tm && tm.name) { const sm = document.createElement('small'); sm.textContent = '[' + String(tm.name).slice(0, 12) + ']'; row.appendChild(sm); }
  row.appendChild(tx); log.appendChild(row); while (log.children.length > 60) log.removeChild(log.firstChild); log.scrollTop = log.scrollHeight;
  if (!$('lchat').classList.contains('open') && m.id !== app.myId) { lchat.n++; const nb = $('lchat-n'); nb.textContent = String(lchat.n); nb.style.display = 'inline'; }
}
function lobbyChatRoom(code) { lobbyChatInit(); if (lchat.room !== code) { lchat.room = code; lchat.n = 0; const l = $('lchat-log'); if (l) l.innerHTML = ''; const nb = $('lchat-n'); if (nb) nb.style.display = 'none'; } }
function renderLobby() {
  const m = app.room; if (!m) return;
  const meP = m.players.find((p) => p.id === app.myId);
  if (meP) { app.char = meP.char; app.skin = meP.skin | 0; }
  $('lobby-code').textContent = m.code; lobbyChatRoom(m.code);
  $('lobby-count').textContent = `${m.players.length}/${m.combat ? Math.min(16, Math.max(1, (m.teams || []).length, Math.ceil(m.players.length / 4)) * 4) : MAX_PLAYERS}`;   /* v683: Jang = 4 players per team, so ONE team shows 1/4, two teams 1/8 ... (the room still takes up to 4 teams = 16) */
  renderTeams(m);
  const slots = $('lobby-players'); slots.innerHTML = '';
  slots.classList.toggle('cmb', !!m.combat);
  if (m.combat) {   /* v430: the MAIN LOBBY list = only the players who are not in a team yet (name + a light that blinks while they talk) */
    const loose = m.players.filter((p) => !(m.teams || []).some((t) => t.ids.includes(p.id)));
    loose.forEach((p) => { const d = document.createElement('div'); d.className = 'slot'; d.innerHTML = '<b class="vlt" data-vid="' + p.id + '"></b><span>' + p.name.replace(/[<>&"]/g, '') + '</span>' + (p.id === m.hostId ? '<span>\u{1F451}</span>' : '') + (p.id === app.myId ? '<span class="you">YOU</span>' : ''); slots.appendChild(d); });
    if (!loose.length) { const d = document.createElement('div'); d.className = 'slot empty'; d.innerHTML = '<span>Everybody is in a team</span>'; slots.appendChild(d); }
  }
  for (let i = 0; i < (m.combat ? 0 : MAX_PLAYERS); i++) {
    const p = m.players[i], d = document.createElement('div'); d.className = 'slot' + (p ? '' : ' empty');
    d.innerHTML = p ? `<i style="background:${CHARACTERS[p.char].color}"></i><span>${p.name.replace(/[<>&]/g, '')}</span>${p.id === m.hostId ? '<span>\u{1F451}</span>' : ''}${p.id === app.myId ? '<span class="you">YOU</span>' : ''}` : '<i style="background:#888"></i><span>Waiting for player...</span>';
    slots.appendChild(d);
  }
  const others = m.players.filter((p) => p.id !== app.myId), taken = new Set(others.map((p) => p.char)), takenSkin = new Set(others.map((p) => p.skin | 0));
  charCards($('lobby-chars'), { small: true, jang: !!m.combat, onPick: (skin) => {
    if (skin < 4 ? taken.has(skin) : takenSkin.has(skin)) return;
    const slot = skin < 4 ? skin : !taken.has(app.char) ? app.char : [0, 1, 2, 3].find((i) => !taken.has(i));
    if (slot === undefined) return; A.sfx.select(); app.net.send({ t: 'char', char: slot, skin }); } });
  markChars($('lobby-chars'), app.skin, taken, takenSkin);
  const host = m.hostId === app.myId;
  levelCards($('lobby-levels'), { onPick: (id) => { if (host) { A.sfx.click(); app.net.send({ t: 'level', level: id }); } } });
  $('lobby-levels').querySelectorAll('.card').forEach((d) => { d.classList.toggle('sel', +d.dataset.id === m.level); if (!host) d.style.cursor = 'default'; });
  $('lobby-level-note').textContent = host ? '(you choose)' : '(host chooses)'; { const lb = $('lobby-level-block'); if (lb) lb.style.display = m.combat ? 'none' : ''; }
  { const dn = $('lobby-dnote'); if (dn) { dn.style.display = !host && m.combat ? '' : 'none'; dn.textContent = 'BOT DIFFICULTY: ' + String(m.diff || 'medium').toUpperCase() + '  (the host decides)'; } }   /* v656: joiners see the level the host picked */
  { const ld = $('lobby-dsel'); if (ld) { ld.style.display = host && m.combat ? '' : 'none'; window.__paintDiff(); } if (host && m.combat && app.net) app.net.send({ t: 'cdiff', d: OPT.diff || 'medium' }); }
  { const lq = $('lobby-qsel'), qn = $('lobby-qnote'); if (lq) { lq.style.display = host && m.combat ? '' : 'none'; window.__paintSq(); } if (qn) { const q = String(m.sq || 'off'); qn.style.display = !host && m.combat && q !== 'off' ? '' : 'none'; qn.textContent = 'AI SQUAD (SCIENCE-DAAN): ' + q.toUpperCase().replace('VHARD', 'VERY HARD') + (m.sqa && q !== 'off' ? ' + ALLIANCE (squad and bots hunt only you)' : '') + '  (the host decides)'; } if (host && m.combat && app.net) { app.net.send({ t: 'csq', q: OPT.sq || 'off' }); app.net.send({ t: 'csqa', a: !!OPT.sqa }); } }   // v829: the host picks the AI SQUAD in the team lobby   // v333: the host picks the BOT DIFFICULTY in the team lobby
  { const sb = $('b-shuffle'); if (sb) sb.style.display = host && m.combat && m.players.length >= 2 ? '' : 'none'; }
  const liveM = !!m.combat && (m.phase === 'race' || m.phase === 'countdown');   /* v716: a match is running: START becomes SPECTATE THE MATCH */
  $('b-start').disabled = liveM ? false : !host; $('b-start').firstElementChild.textContent = liveM ? 'SPECTATE THE MATCH' : host ? 'START' : 'WAITING FOR HOST';
  $('lobby-hint').textContent = m.combat ? (host ? 'Make a team (name it) or tap JOIN on one. Every team needs 2 to 4 players; players without a team are placed by FILL. Host: press START.' : 'Make a team or tap JOIN on one. The host starts the match.') : host ? (m.players.length < 2 ? 'Tell friends to tap MULTIPLAYER on the same link. You can also start alone.' : 'Everyone ready? Hit start!') : 'The host will start the race.';
  if (liveM) $('lobby-hint').textContent = 'A match is running. Tap SPECTATE THE MATCH to watch any player. You can play again in the next match.';
  { const mt = (m.teams || []).find((t) => t.ids.includes(app.myId)); stage.setLobby(m.combat ? m.players.filter((p) => p.id === app.myId || (mt && mt.ids.includes(p.id))) : m.players); }   /* v430: the stage shows ONLY me, plus the people who joined MY team (never the main lobby) */
}
/* v759 THE PRE-MATCH HALL: 'hall' arrives first (everybody stands in the greenhouse hall), the phone builds the match behind it HELD (window.__hallHold keeps the plane frozen), answers 'hready', and the real 'go' (rel:1) lets everybody's plane start at the same moment. */
function hallTalk(on) { if (!voice) return; if (on) { if (!voice.ptt) voice.setPtt(true, false); if (!voice.want) voice.setMic(true).then(() => voiceUI()); voice.setHeld(true); } else voice.setHeld(false); voiceUI(); }
function warmHold() { try { const r = race; if (r && r.scene && !r._hcw && renderer.compileAsync) { r._hcw = 1; renderer.compileAsync(r.scene, r.camera).catch(() => {}); } } catch (e) { /* noop */ } }   /* v764: the hidden match's shaders compile on the driver's own threads while the hangar runs (no freeze at the start of the plane scene) */
function hallAbort() { if (!hallS) return; clearInterval(hallS.iv); hallS = null; window.__hallHold = false; closeHall(); try { voiceSync(); } catch (e) { /* noop */ } }
function onHall(m) {
  const room = app.room; if (!room || !room.combat || !m.go) return;
  A.initAudio(); try { if (window.__phCloseVictory) window.__phCloseVictory(); } catch (e) { /* noop */ }
  hallAbort(); closeHall();
  const api = startHall({ ppl: m.ppl || [], myId: app.myId, ms: m.ms || 20000, isTouch: IS_TOUCH, send: (x) => app.net.send(x), talk: hallTalk, canTalk: () => !!voice });
  const h = hallS = { api, go: m.go, built: false, readySent: false, t0: performance.now(), iv: 0 };
  app.net.send({ t: 'hready', ph: 0 });
  try { voiceSync(); } catch (e) { /* noop */ }   // in the hall everybody hears everybody
  { const w8 = setInterval(() => { if (hallS !== h) { clearInterval(w8); return; } const el = performance.now() - h.t0; if ((h.api && h.api.actorsReady() && el > 1500) || el > 9000) { clearInterval(w8); window.__hallHold = true; try { buildCombat(m.go); h.built = true; h.t1 = performance.now(); } catch (e) { console.error(e); } } }, 150); }   /* v759: the match is built only after the hall's characters are loaded (they used to compete with the match build and never appeared on a phone) */
  h.iv = setInterval(() => {
    if (hallS !== h) { clearInterval(h.iv); return; }
    if (!app.room || !app.net || !app.net.connected) { hallAbort(); return; }
    const el = (performance.now() - h.t0) / 1000; if (h.api) h.api.setProg(el / 20);
    if (h.built && !h.readySent) { const cs = race && race.mission && race.mission.cs; if ((cs && cs.on && !loadScreen.visible) || performance.now() - h.t1 > 70000) { h.readySent = true; warmHold(); if (h.api) h.api.setReady(); app.net.send({ t: 'hready', ph: 1 }); } }
  }, 300);
}
/* v759: SOLO / SOLO + INTELLIDROID: the same hangar opens first (offline, only me), the match is built behind it held, and the plane starts after >= 10 s once the map is ready */
function localHall(run) {
  if (true) { run(); return; }   /* v765: the hangar is switched OFF: solo / solo + INTELLIDROID start straight in the plane (remove this line to bring it back) */
  A.initAudio(); hallAbort();
  const me = { id: app.myId || 1, name: String(app.name || 'YOU').slice(0, 14), char: app.char | 0, skin: app.skin | 0, tm: 0 };
  const api = startHall({ ppl: [me], myId: me.id, ms: 20000, isTouch: IS_TOUCH, send: () => {}, talk: () => {}, canTalk: () => false, solo: true });
  if (!api) { run(); return; }
  const h = hallS = { api, local: true, built: false, readySent: false, t0: performance.now(), iv: 0 };
  window.__hallHold = true;
  { const w8 = setInterval(() => { if (hallS !== h) { clearInterval(w8); return; } const el = performance.now() - h.t0; if ((h.api.actorsReady() && el > 1500) || el > 9000) { clearInterval(w8); try { run(); h.built = true; h.t1 = performance.now(); } catch (e) { console.error(e); } } }, 150); }
  h.iv = setInterval(() => {
    if (hallS !== h) { clearInterval(h.iv); return; }
    const now = performance.now(), el = (now - h.t0) / 1000; h.api.setProg(el / 18);
    if (h.built && !h.readySent) { const cs = race && race.mission && race.mission.cs; if ((cs && cs.on && !loadScreen.visible) || now - h.t1 > 70000) { h.readySent = true; h.rAt = now; warmHold(); h.api.setReady(1, 1); } }
    if (h.readySent && el >= 20 && now - h.rAt >= 15000) { clearInterval(h.iv); hallS = null; window.__hallHold = false; closeHall(); }
  }, 250);
}
function hallRelease() {
  const h = hallS; clearInterval(h.iv); hallS = null; window.__hallHold = false; closeHall(); try { voiceSync(); } catch (e) { /* noop */ }
  if (!h.built) { buildCombat(h.go); return; }
  try { const cs = race && race.mission && race.mission.cs; if (cs && cs.sim && cs.sim.hello) cs.sim.hello(); } catch (e) { /* noop */ }   // the server's bots / loot exist only from this moment: ask again
}
function onGo(m) {
  if (app.vw) app.vw.clear();   // v774
  A.initAudio(); try { if (window.__phCloseVictory) window.__phCloseVictory(); } catch (e) { /* noop */ }
  if (m.rel && hallS) { hallRelease(); return; }
  buildCombat(m);
}
function buildCombat(m) {
  if (race) { race.destroy(); race = null; }
  const room = app.room; if (!room) return;
  if (room.combat) {   // v189 TEAM UP, simple version: everybody in the room plays Jang on their OWN map against the bots (no shared world yet)
    app.level = 0; loadScreen.show('JANG', 'LOADING...');
    const ord = (m.order && m.order.length ? m.order : room.players.map((p) => p.id)), nn = ord.length, teamOf = m.teamOf || Object.fromEntries(ord.map((id) => [id, 0])), spec = !!m.spec, tm = spec ? 99 : teamOf[app.myId] | 0, tmates = spec ? [] : ord.filter((id) => (teamOf[id] | 0) === tm);   /* v716: a SPECTATOR belongs to no team (tm 99) */   // v274: the server places every player in a team (0..2); each team flies its own plane
    const tm0 = { nTeams: new Set(ord.map((id) => teamOf[id] | 0)).size, shared: nn >= 2 || spec, seed: m.seed | 0, tm, si: tmates.indexOf(app.myId), myId: app.myId, teamOf, seatOf: Object.fromEntries(tmates.map((id, i) => [id, i])), teamName: spec ? 'SPECTATOR' : (m.teamNames || [])[tm] || '', friendly: !!m.friendly && !spec, spectator: spec };
    requestAnimationFrame(() => setTimeout(() => { startJang(tm0); }, 40));
    return;
  }
  const players = m.order.map((id) => room.players.find((p) => p.id === id)).filter(Boolean);
  app.level = m.level;
  race = new Race(m.level, players, app.myId, { multi: true, jang: !!(room && room.combat), t0: m.t0, seed: m.seed }); race.syncAct();
  if (room.combat) { race.combatOnly = true; race.onCombatDone = leaveToTitle; }   // TEAM UP COMBAT: the server starts the mission by itself; at the end everybody goes back to the menu
  resize(); show('none'); tryLock();
}

// ------------------------------------------------------------------ input
function tryLock() { if (race && !race.over && document.pointerLockElement !== canvas) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* needs a user gesture */ } } }
window.addEventListener('ph-guide-closed', () => { if (!IS_TOUCH && race && !race.over && !race.menuOpen) tryLock(); });   // v441: after the guide the mouse goes back to the game
function exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (locked) hadLock = true;
  else if (hadLock && !cursorMode && race && !race.over && !race.menuOpen && !IS_TOUCH && !race.bigMapOpen && !document.body.classList.contains('m-open') && !invOpen() && !(race.mission && race.mission.cs && race.mission.cs.spec) && !(window.phGuide && window.phGuide.isOpen())) openPause(); /* v692: the pointer is released on purpose when you start spectating - no menu pops up over the teammate's screen */ // Esc releases the mouse -> show the menu
  if (!locked) hadLock = false;
  if (locked && race && race.jang && !IS_TOUCH) cmTip();
  $('click-hint').classList.toggle('show', !cursorMode && !(window.phGuide && window.phGuide.isOpen()) && !!race && !race.over && !race.menuOpen && !race.bigMapOpen && !invOpen() && !locked && !document.body.classList.contains('m-open'));
});
let hadLock = false;
/* v872 LAPTOP CURSOR MODE (the PC-shooter way, PUBG / Fortnite style): the mouse is locked to the camera, so a button (FOLLOW, GET IN, REVIVE, NEXT, bag ...) could only be reached by pressing Esc - which opens the pause menu and then needs Esc + a click to get back (the 'it keeps coming back' loop).
   Now: HOLD ALT = the cursor is free (no pause menu, the match keeps going, WASD still moves you), click what you need, release ALT = back to aiming. A quick TAP of ALT keeps the cursor free until the next tap, a click on the game, or Esc. */
let cursorMode = false, cmDownAt = 0;
function cmTipEl() { let t = document.getElementById('cursor-tip'); if (!t) { t = document.createElement('div'); t.id = 'cursor-tip'; t.textContent = 'MOUSE FREE \u2022 click a button \u2022 release ALT (or click the game) to aim'; document.body.appendChild(t); } return t; }
function cursorModeOn() { if (cursorMode || IS_TOUCH || !race || race.over || race.menuOpen || !race.jang) return; cursorMode = true; hadLock = false; race.fireHeld = false; document.body.classList.add('cursor-mode'); cmTipEl().classList.add('show'); exitLock(); const h = $('click-hint'); if (h) h.classList.remove('show'); }
function cursorModeOff(relock) { if (!cursorMode) return; cursorMode = false; document.body.classList.remove('cursor-mode'); const t = document.getElementById('cursor-tip'); if (t) t.classList.remove('show'); if (relock && race && !race.over && !race.menuOpen && !race.bigMapOpen && !invOpen() && !document.body.classList.contains('m-open') && !(window.phGuide && window.phGuide.isOpen())) tryLock(); }
function cmTip() { try { const n = +(localStorage.getItem('ph_cmtip') || 0); if (n >= 3 || window.__cmTipShown) return; window.__cmTipShown = 1; localStorage.setItem('ph_cmtip', String(n + 1)); setTimeout(() => { const cs = race && race.mission && race.mission.cs; if (cs && cs.on && cs.banner && !cs.over) cs.banner('TIP: HOLD ALT to use the mouse on buttons - release to aim.  P = menu', 7); }, 4000); } catch (e) { /* noop */ } }
document.addEventListener('pointerlockerror', () => { if (!IS_TOUCH && race && !race.over && !race.menuOpen && !cursorMode) { const h = $('click-hint'); if (h) h.classList.add('show'); } });   // the browser refused the relock (it wants a click): say so
const invOpen = () => { const cs = race && race.mission && race.mission.cs; return !!(cs && ((cs.inv && cs.inv.isOpen()) || (cs.followPanel && cs.followPanel.style.display !== 'none'))); };   /* v864: the FOLLOW list (parachute) frees the mouse like the bag does */
document.addEventListener('inv-closed', () => { if (!IS_TOUCH) tryLock(); });
let dragging = false;
canvas.addEventListener('mousedown', (e) => { dragging = true; if (cursorMode) cursorModeOff(false); if (race && !race.over) {
  if (race.meta.city && !race.hunt && document.pointerLockElement === canvas && !race.menuOpen) { if (e.button === 0) { race.fireHeld = true; race.punch(); } else if (e.button === 2) { if (race.weapon === 'sniper' && race.aiming) { race.aimHold(false); race._rcSkip = true; } else { race.aimHold(true); race._rcT = performance.now(); race._rcSkip = false; } } return; }   // laptop: LEFT click fires (or punches), hold RIGHT click to aim
  if (e.button === 0 && race.hunt && document.pointerLockElement === canvas && !race.menuOpen) race.fireHeld = true; else if (e.button === 0 && race.multi && document.pointerLockElement === canvas && !race.menuOpen) race.swing(); else tryLock(); } });
window.addEventListener('mouseup', (e) => { dragging = false; if (race) { if (e.button === 2) { if (race.weapon === 'sniper' && race.aiming && !race._rcSkip && performance.now() - (race._rcT || 0) < 350) { /* v298: a quick right click leaves the scope ON (click again to lower it); holding it still works as hold-to-aim */ } else race.aimHold(false); race._rcSkip = false; } else race.fireHeld = false; } });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('wheel', (e) => { if (race && race.scoped && !race.menuOpen) { e.preventDefault(); race.zoomScope(e.deltaY < 0 ? 1 : -1); } }, { passive: false });   // scroll (or trackpad pinch) while scoped = zoom in / out
for (const [id, d] of [['sz-in', 1], ['sz-out', -1]]) { const el = $(id); if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (race) race.zoomScope(d); }); }
window.addEventListener('mousemove', (e) => { if (race && !race.over && (document.pointerLockElement === canvas || dragging)) race.look(e.movementX, e.movementY); });
$('click-hint').addEventListener('click', tryLock);
for (const ev of ['contextmenu', 'selectstart', 'dragstart']) document.addEventListener(ev, (e) => { if (!(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) e.preventDefault(); });   // v237: no copy / look-up / search popup on long press (iPhone)
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter') { if (app.screen === 'profile') $('b-profile-next').click(); else if (app.screen === 'mp') $('b-join').click(); } return; }
  if (e.code === 'AltLeft' || e.code === 'AltRight') { if (!IS_TOUCH && race && race.jang && !race.over) { e.preventDefault(); if (!e.repeat && !race.menuOpen) { if (cursorMode) cursorModeOff(true); else { cursorModeOn(); cmDownAt = e.timeStamp; } } return; } }   /* v872 */
  if (race && !race.over) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault(); }
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') press.jump = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') press.dive = true;
  if (voiceOn() && voice && voice.ptt && e.code === 'KeyT') { if (e.repeat) { keys.delete(e.code); return; } if (window.phMicTap()) { window.phMicToggle(); keys.delete(e.code); return; } if (!voice.want) setTimeout(() => { if (voice.held || !voice.want) voice.setMic(true).then(() => voiceUI()).catch(() => {}); }, 60); voice.setHeld(true); voiceUI(); keys.delete(e.code); return; }   // v386: hold T to talk (push to talk)
  if (voiceOn() && !e.repeat && (e.code === 'KeyT' || e.code === 'KeyL')) { $(e.code === 'KeyT' ? 'vc-mic' : 'vc-spk').click(); keys.delete(e.code); return; }   // v236: T = talk (mic on/off), L = loud speaker (hear teammates on/off); V is the weapon swap again
  if (e.code === 'KeyM') { if (race && !race.over && race.meta.city) race.toggleMap(); else toggleSound(); }
  if (e.code === 'Tab' && race && race.meta.city) { e.preventDefault(); const csT = race.mission && race.mission.cs; if (csT && csT.on && csT.inv) { if (!e.repeat && !race.menuOpen && !race.over) csT.inv.toggle(); } else race.toggleMap(); return; }   /* v526: TAB opens / closes the BACKPACK in Jang (the map stays on M) */
  if (e.code === 'Escape') { const open = ['s-help', 's-about', 's-settings'].map($).find((x) => x && x.classList.contains('active')); if (open) { $({ 's-help': 'b-help-close', 's-about': 'b-about-close', 's-settings': 'b-settings-close' }[open.id]).click(); return; } }   // v224: Esc closes any page that sits on top
  if (e.code === 'Escape' && race && race.bigMapOpen) { race.toggleMap(false); return; }
  { const cs = race && race.mission && race.mission.cs; if (cs && cs.on && cs.inv) { if (e.code === 'Escape' && cs.inv.isOpen()) { cs.inv.toggle(false); return; } if (!e.repeat && !race.menuOpen && !race.over) { if (cs.inv.isOpen()) { const km = { KeyF: 'med', KeyP: 'pills', KeyA: 'inject', KeyS: 'smoke', KeyO: 'molotov', KeyG: 'grenade', KeyV: 'vest', KeyH: 'helmet', KeyB: 'scope' }, ik = km[e.code]; if (ik) { e.preventDefault(); cs.useItem(ik); cs.inv.render(); keys.delete(e.code); return; } }   /* v526: with the BACKPACK open one key uses each item (F first aid, P pain pills, A adrenaline ...) */ if (e.code === 'KeyI') { cs.inv.toggle(); return; } if (e.code === 'KeyJ' && cs.jet) { cs.jet.toggle(); return; } if (e.code === 'KeyF') { cs.swapPick(); return; } if (e.code === 'KeyG') { cs.cycleThrow(); return; } if (e.code === 'KeyN') { cs.cycleThrow('molotov'); return; } if (e.code === 'Digit9') { cs.cycleThrow('smoke'); return; } const k = { Digit6: 'med', Digit7: 'pills', Digit8: 'inject', Digit0: 'scope' }[e.code]; if (k) { cs.useItem(k); return; }
      /* v264 (PUBG): 1 / 2 = the two guns in your hands, 3 = GRENADE, 4 = MOLOTOV (then fire to throw) */
      if (/^Digit[1-5]$/.test(e.code) && !race.drive) { const n = +e.code.slice(5); if (n <= 2) { const g = cs.guns()[n - 1]; if (g && race.weapon !== g) race.equip(g); } else if (n === 3) cs.cycleThrow(undefined, true, 'molotov'); else if (n === 4) cs.cycleThrow('molotov', true); else cs.cycleThrow('shield', true);   /* v651: 3 = grenade (smoke when no grenade), 4 = MOLOTOV; v759: 5 = STEEL SHIELD */   /* v596: pressing the number of the weapon already in your hands does nothing (it used to put it away); only another slot changes it */ cs._sk = ''; return; } } } }
  if (race && race.mission && document.body.classList.contains('m-open')) { if (e.code === 'Enter') { race.mission.pressStart(); return; } if (e.code === 'Escape') { race.mission.panelClosed = true; race.mission.showPanel(false); return; } }
  if (e.code === 'KeyJ' && race && !race.jang && race.gjet && !e.repeat && !race.menuOpen && !race.over && race.wallet.hasJet()) { race.gjet.toggle(); return; }   /* v858: GTA city: J = the jetpack bought in the store */
  if (e.code === 'KeyG') press.grab = true;
  if (race && !race.over && !race.menuOpen && race.meta.city) { if (e.code === 'KeyT') $('b-auto').click(); else if (e.code === 'KeyZ') race.toggleCrouch(); else if ((e.code === 'ControlLeft' || e.code === 'KeyX') && !e.repeat) race.toggleProne(); else if (e.code === 'KeyF') race.punch(); else if (e.code === 'KeyV') race.cycleWeapon(); else if (e.code === 'KeyR') race.reload(); else if (e.code === 'KeyX') race.toggleFireMode(); else if (/^Digit[1-5]$/.test(e.code)) { const L = race.wallet.cycle(), n = +e.code.slice(5) - 1; if (L[n] !== undefined) race.equip(L[n]); } else if (e.code === 'Equal' || e.code === 'NumpadAdd') race.zoomScope(1); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') race.zoomScope(-1); }
  if (e.code === 'KeyU' && race && !race.over && !race.menuOpen && !e.repeat) race.phoneToggle();   // v882: mobile phone (GTA)
  if (e.code === 'KeyL' && race && !race.over && !e.repeat) race.toggleLights();
  if (e.code === 'KeyY' && !e.repeat && race && !race.menuOpen && race.toggleGL) { race.toggleGL(); keys.delete(e.code); return; }   // v853: grenade launcher on / off
  if (e.code === 'KeyB' && race && !race.menuOpen) { if (race.meta.city && isGun(race.weapon)) race.toggleFireMode(); else race.swing(); }
  if (e.code === 'KeyN' && race && !race.over && !race.menuOpen && !e.repeat) race.toggleRScope();   // v481: N = rifle scope on / off
  if (e.code === 'KeyC' && race && !race.over && !e.repeat) race.toggleCar();
  if (e.code === 'KeyH' && race && !race.menuOpen) race.honkOn();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (race && !race.over) (race.menuOpen ? closePause() : openPause()); }
});
window.addEventListener('keyup', (e) => { if ((e.code === 'AltLeft' || e.code === 'AltRight') && race && race.jang) { e.preventDefault(); if (cursorMode && e.timeStamp - cmDownAt >= 350) cursorModeOff(true); return; }   /* v872: ALT held = free mouse, released = aim again (a quick tap keeps it free) */
  keys.delete(e.code); if (e.code === 'KeyT' && voice && voice.held && !window.phMicTap()) { voice.setHeld(false); voiceUI(); } if (e.code === 'KeyH') A.hornStop(); });
window.addEventListener('blur', () => { keys.clear(); dragging = false; cursorModeOff(false); });
window.addEventListener('resize', resize);
// v480: phones sometimes report the OLD screen size when they fire 'resize' (rotation, address bar, keyboard) - the picture then stayed stretched. Re-check the real size a few times a second and after a rotation.
try { setInterval(() => { if (stage && (resize.w !== window.innerWidth || resize.h !== window.innerHeight)) resize(); }, 400); addEventListener('orientationchange', () => { setTimeout(resize, 250); setTimeout(resize, 900); }); if (window.visualViewport) window.visualViewport.addEventListener('resize', () => setTimeout(resize, 60)); } catch (e) { /* old browser */ }

function toggleSound() { app.muted = !app.muted; A.setMuted(app.muted); const bs = $('b-sound'); if (bs) bs.textContent = 'SOUND: ' + (app.muted ? 'OFF' : 'ON'); syncPause(); try { document.querySelectorAll('#set-snd').forEach((r) => r.classList.toggle('on', !app.muted)); } catch (e) { /* noop */ } }


// ------------------------------------------------------------------ v360 SETTINGS (PUBG Mobile style): left tabs, one page of rows. Opened from the title, the lobby and the in-match menu (gear > SETTINGS)
let setFrom = '';
const PK_DEF = { gun: 1, ammo: 1, med: 1, armor: 1, throw: 1, gear: 1, eq: 1, at: 1, w_pistol: 1, w_revolver: 1, w_smg: 1, w_ak: 1, w_ak49: 1, w_m4: 1, w_shotgun: 1, w_sniper: 1 };
OPT.pk = Object.assign({}, PK_DEF, OPT.pk || {});
function setTab(pg) {
  const nm = { basic: 'BASIC', gfx: 'GRAPHICS', audio: 'AUDIO', sens: 'SENSITIVITY', ctrl: 'CONTROLS', pick: 'PICK UP' };
  document.querySelectorAll('#s-settings .ps-tab').forEach((b) => b.classList.toggle('on', b.dataset.pg === pg));
  document.querySelectorAll('#s-settings .ps-pg').forEach((p) => p.classList.toggle('on', p.dataset.pg === pg));
  $('ps-title').textContent = nm[pg] || '';
  const pp = document.querySelector('#s-settings .ps-pages'); if (pp) pp.scrollTop = 0;
}
function paintSettings() {
  document.querySelectorAll('.qrow[data-k]').forEach((r) => r.classList.toggle('on', !!OPT[r.dataset.k]));
  document.querySelectorAll('#s-settings .qrow[data-pk]').forEach((r) => r.classList.toggle('on', !!OPT.pk[r.dataset.pk]));
  $('set-mictap').classList.toggle('on', window.phMicTap());
  $('set-mm').classList.toggle('on', A.isMusicMuted()); $('set-snd').classList.toggle('on', !app.muted);
  document.querySelectorAll('#set-gfx button').forEach((b) => b.classList.toggle('on', b.dataset.q === 'low' ? !!Q.low : b.dataset.q === 'pretty' ? !!Q.pretty && !Q.low : !Q.low && !Q.pretty));
  document.querySelectorAll('#set-fps button').forEach((b) => b.classList.toggle('on', (parseInt(b.dataset.f, 10) || 0) === (Q.fps | 0)));
  const b = $('set-cust'); b.disabled = false; b.classList.remove('idle');
}
function openSettings(from, tab) {
  setFrom = from || 'title'; paintSettings(); setTab(tab || 'basic');
  const s = $('s-settings'); s.classList.remove('hidden'); s.classList.add('active'); document.body.classList.add('set-open');
}
function closeSettings() {
  const s = $('s-settings'); s.classList.remove('active'); s.classList.add('hidden'); document.body.classList.remove('set-open');
  if (setFrom === 'pause' && race && race.menuOpen) $('pause').classList.remove('hidden');
  setFrom = '';
}
document.querySelectorAll('#s-settings .ps-tab').forEach((b) => { b.onclick = () => { A.sfx.click(); setTab(b.dataset.pg); }; });
tapBtn($('set-mictap'), () => { A.sfx.click(); try { localStorage.setItem('ph_mictap', window.phMicTap() ? '0' : '1'); } catch (e) { /* ignore */ } if (voice && voice.held) { voice.setHeld(false); } $('set-mictap').classList.toggle('on', window.phMicTap()); try { voiceUI(); } catch (e) { /* ignore */ } });
tapBtn($('set-mm'), () => { A.initAudio(); A.sfx.click(); A.setMusicMuted(!A.isMusicMuted()); });
window.addEventListener('ph-musicmute', () => { const r = $('set-mm'); if (r) r.classList.toggle('on', A.isMusicMuted()); });
tapBtn($('set-snd'), () => { A.initAudio(); toggleSound(); A.sfx.click(); paintSettings(); });
document.querySelectorAll('#set-gfx button').forEach((b) => { b.onclick = () => { setGfxLevel(b.dataset.q); A.sfx.click(); }; });
document.querySelectorAll('#set-fps button').forEach((b) => { b.onclick = () => { Q.fps = parseInt(b.dataset.f, 10) || 0; try { localStorage.setItem('ph_fps', String(Q.fps)); } catch { /* ignore */ } A.sfx.click(); paintSettings(); }; });
document.querySelectorAll('#s-settings .qrow[data-pk]').forEach((r) => { r.onclick = () => { A.sfx.click(); OPT.pk[r.dataset.pk] = OPT.pk[r.dataset.pk] ? 0 : 1; saveOpts(); paintSettings(); }; });

// ------------------------------------------------------------------ in-game menu
function setGfxLevel(q) { Q.low = q === 'low'; Q.pretty = q === 'pretty'; try { localStorage.setItem('ph_low', Q.low ? '1' : '0'); localStorage.setItem('ph_pretty', Q.pretty ? '1' : '0'); } catch { /* ignore */ } if (Q.pretty) { Q.low2 = false; Q.lagT = 0; } applyGfx(); syncGfx(); paintSettings(); }
function syncGfx() { $('p-gfx').textContent = '\uD83D\uDDA5 GFX: ' + (Q.low ? (Q.auto && !(() => { try { return localStorage.getItem('ph_low') !== null; } catch { return false; } })() ? 'SMOOTH (auto)' : 'SMOOTH') : Q.pretty ? 'PRETTY' : 'BALANCED'); }
function syncPause() {
  $('p-sound').textContent = '\uD83D\uDD0A SOUND: ' + (app.muted ? 'OFF' : 'ON');
}
window.phClosePause = () => { try { if (race && race.menuOpen) closePause(); } catch { /* ignore */ } };
function openPause() {
  if (!race || race.over || race.menuOpen) return;
  // v690: the pause / settings menu opens while spectating too (v455 blocked it: the gear button was there but did nothing)
  if (race.bigMapOpen) race.toggleMap(false);
  race.menuOpen = true;
  const live = race.multi || !!(race.jangTeam && race.jangTeam.shared && race.jangTeam.net);   /* v692: a team match with real teammates never pauses (the Esc menu used to freeze your bleed-out clock and your position for the others) */
  if (!live && !race.paused) { race.paused = true; race.pauseAt = performance.now(); }
  cursorModeOff(false); exitLock(); keys.clear(); setSprintLock(false); touch.x = touch.y = 0; touch.jump = false; touch.sl = touch.sr = touch.gas = touch.brk = touch.hb = 0; touch.bs = 0;
  $('p-title').textContent = live ? 'Menu' : 'Paused';
  $('p-info').textContent = (race.jang ? 'JANG \u2022 ' + (GOJRA ? 'GOJRA MAP' : 'DEFAULT MAP') : race.meta.name) + (live ? '  \u2022  the match goes on!' : '');   /* v831: a Jang match is no 'Punjabi GTA' level */
  syncGfx();
  $('p-retry').classList.toggle('hidden', live);
  $('p-full').classList.toggle('hidden', !(document.documentElement && document.documentElement.requestFullscreen));
  syncPause();
  $('pause').classList.remove('hidden'); $('click-hint').classList.remove('show');
  A.sfx.click();
}
function closePause() {
  if (!race || !race.menuOpen) return;
  if (race.paused) { race.t0 += performance.now() - race.pauseAt; race.paused = false; }
  race.menuOpen = false;
  $('pause').classList.add('hidden'); $('pset').classList.add('hidden'); $('s-settings').classList.remove('active'); $('s-settings').classList.add('hidden'); document.body.classList.remove('set-open'); setFrom = '';
  tryLock();
}
$('b-menu').addEventListener('click', () => (race && race.menuOpen ? closePause() : openPause()));
$('b-auto').addEventListener('click', () => { if (aaLocked()) { A.sfx.back && A.sfx.back(); if (race) race.toast('AUTO AIM IS LOCKED OFF: 2 OR MORE TEAMS'); return; } A.sfx.click(); OPT.autoAim = !OPT.autoAim; saveOpts(); document.querySelectorAll('.qrow[data-k]').forEach((r) => r.classList.toggle('on', !!OPT[r.dataset.k])); if (race) race.toast(OPT.autoAim ? 'AUTO AIM ON' : 'AUTO AIM OFF - aim with the circle'); });
$('b-gm').addEventListener('click', () => { A.sfx.click(); if (race && race.menuOpen) { closePause(); return; } if (race && !race.menuOpen) { openPause(); try { if (document.pointerLockElement) document.exitPointerLock(); } catch {} } });
$('p-settings').onclick = () => { A.sfx.click(); $('pause').classList.add('hidden'); openSettings('pause'); };
$('p-credits').onclick = () => { A.sfx.click(); $('credits-pg').classList.remove('hidden'); };   /* v591: credits have their own button + page */
$('credits-back').onclick = () => { A.sfx.click(); $('credits-pg').classList.add('hidden'); };
// ---- v236 button layout: drag + size any on-screen button in Settings, then DONE locks it (saved on this phone, as a fraction of the screen so it survives a rotation)
const LAY_IDS = ['a-punch', 'a-aim', 'a-jump', 'a-crouch', 'a-prone', 'a-reload', 'a-gl', 'a-fmode', 'a-weapon', 'a-leanl', 'a-leanr', 'c-bag', 'c-jetbtn', 'vc', 'c-dive', 'c-pullup', 'c-follow', 'joy', 'scope-zoom'];   /* v272: the MOVE pad (joystick) can be moved and resized too */
let LAY = {}; try { LAY = JSON.parse(localStorage.getItem('ph_layout') || '{}') || {}; } catch (e) { LAY = {}; }
// v593 (v663: new numbers) DEFAULT PHONE LAYOUT (Jang, Android + iPhone): centre (fraction of the screen width / height) and diameter (fraction of the screen height) of every movable button, taken from the layout Haris built on his phone. Works out the shift + scale from wherever the CSS puts the button on THIS phone, so it fits every screen; anything he moves himself (saved LAY entry) wins; RESET returns to this layout.
const LAY_DEF = { 'a-punch': [0.8325, 0.6815, 0.2933], 'a-aim': [0.9419, 0.6897, 0.1306], 'a-jump': [0.9367, 0.5185, 0.1427], 'a-crouch': [0.8273, 0.9123, 0.1316], 'a-prone': [0.9244, 0.8795, 0.1316], 'a-reload': [0.7173, 0.6774, 0.1255], 'a-gl': [0.715, 0.80, 0.11], 'a-fmode': [0.8334, 0.4364, 0.1146], 'a-leanl': [0.0789, 0.5990, 0.1000], 'a-leanr': [0.2126, 0.6118, 0.1048], 'c-bag': [0.2455, 0.8805, 0.1228], joy: [0.1461, 0.8120, 0.3282] };   /* v663: re-taken from Haris's new phone screenshot (iPhone, 2532x1170) */
const DEFAPP = {};   // what the default layout applied to each button right now ({x, y, s} like a saved entry), so dragging a default button starts from where it is
const layGet = (id) => LAY[id] || (DEFAPP[id] ? { x: DEFAPP[id].x, y: DEFAPP[id].y, s: DEFAPP[id].s } : { x: 0, y: 0, s: 1 });
const layApply = () => { const W = innerWidth, H = innerHeight, defOn = document.body.classList.contains('touch') && document.body.classList.contains('jang-mode'); for (const id of LAY_IDS) { const el = document.getElementById(id); if (!el) continue; const v = LAY[id]; el.classList.toggle('lay-off', !!(v && v.hide && id !== 'joy'));   /* v812: a REMOVED button (customise > REMOVE) is hidden in the match and shown dimmed in the editor */ if (!v && defOn && LAY_DEF[id]) { el.style.translate = ''; el.style.scale = ''; const r = el.getBoundingClientRect(); if (r.width > 4) { const t = LAY_DEF[id], s = (t[2] * H) / r.width, dx = t[0] * W - (r.x + r.width / 2), dy = t[1] * H - (r.y + r.height / 2); el.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px'; el.style.scale = s.toFixed(3); DEFAPP[id] = { x: dx / W, y: dy / H, s }; } continue; } if (v) { el.style.translate = (v.x * W).toFixed(1) + 'px ' + (v.y * H).toFixed(1) + 'px'; el.style.scale = String(v.s || 1); el.style.opacity = v.o != null && v.o < 1 ? String(v.o) : ''; el.classList.toggle('lay-h', !!v.h); 
        { const r = el.getBoundingClientRect(); if (r.width > 4) { const cx = r.x + r.width / 2, cy = r.y + r.height / 2, mx = Math.min(30, W / 2), my = Math.min(30, H / 2), fx = Math.max(mx, Math.min(W - mx, cx)) - cx, fy = Math.max(my, Math.min(H - my, cy)) - cy; if (Math.abs(fx) > 0.5 || Math.abs(fy) > 0.5) { el.style.translate = (v.x * W + fx).toFixed(1) + 'px ' + (v.y * H + fy).toFixed(1) + 'px'; } } } }   /* v659: a button that ended up off the screen (dragged out, or saved on another screen shape / rotation) is shown pulled back in (the saved place is not changed), so a button can never be lost */ else { el.style.translate = ''; el.style.scale = ''; el.style.opacity = ''; el.classList.remove('lay-h'); } } };
const laySave = () => { try { localStorage.setItem('ph_layout', JSON.stringify(LAY)); } catch (e) { /* ignore */ } };
window.phApplyLayout = layApply; layApply(); addEventListener('resize', layApply);
{ let q = 0; new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; layApply(); }); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); setInterval(() => { if (!(document.body.classList.contains('touch') && document.body.classList.contains('jang-mode'))) return; for (const id in LAY_DEF) { if (LAY[id] || DEFAPP[id]) continue; const el = document.getElementById(id); if (el && el.getBoundingClientRect().width > 4) { layApply(); break; } } }, 1500); }   /* v593: default layout needs the buttons visible to measure them */
{ let sel = null, drag = null; const bar = () => $('lay-bar'), on = () => document.body.classList.contains('btn-edit'); document.body.appendChild($('lay-bar'));   // v247: the DONE bar sat under the game canvas (it was inside a lower layer) so it could not be clicked: it now lives directly in the page
  const pick = (t) => { const el = t && t.closest ? t.closest(LAY_IDS.map((i) => '#' + i).join(',')) : null; return el; };
  const rmLab = () => { const b = $('lay-rm'); if (b) b.textContent = sel && LAY[sel.id] && LAY[sel.id].hide ? 'RESTORE' : 'REMOVE'; };
  const mark = (el) => { document.querySelectorAll('.lay-sel').forEach((x) => x.classList.remove('lay-sel')); sel = el; if (el) el.classList.add('lay-sel'); rmLab(); };
  for (const ev of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) window.addEventListener(ev, (e) => { if (on() && pick(e.target)) { e.stopPropagation(); e.stopImmediatePropagation && e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true, passive: false });
  window.addEventListener('pointerdown', (e) => { if (!on()) return; const el = pick(e.target); if (!el) return; e.preventDefault(); e.stopPropagation(); mark(el); const v = layGet(el.id); drag = { el, id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: v.x, y0: v.y }; try { el.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } }, { capture: true, passive: false });
  window.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; e.preventDefault(); const v = LAY[drag.el.id] = LAY[drag.el.id] || layGet(drag.el.id); v.x = drag.x0 + (e.clientX - drag.sx) / innerWidth; v.y = drag.y0 + (e.clientY - drag.sy) / innerHeight; layApply(); }, { capture: true, passive: false });
  const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; laySave(); } }; window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
  const size = (d) => { if (!sel) { gtoast('Tap a button first'); return; } const v = LAY[sel.id] = LAY[sel.id] || layGet(sel.id); v.s = Math.max(0.6, Math.min(1.7, (v.s || 1) + d)); layApply(); laySave(); };
  const hit = (el, fn) => { let t0 = 0; const run = (e) => { e.preventDefault(); e.stopPropagation(); const n = performance.now(); if (n - t0 < 350) return; t0 = n; fn(); }; el.addEventListener('pointerdown', run); el.addEventListener('click', run); el.addEventListener('touchend', run, { passive: false }); };   // v247: answers on the press itself (the game's look / joystick handlers swallowed the later click)
  const opac = (d) => { if (!sel) { gtoast('Tap a button first'); return; } const v = LAY[sel.id] = LAY[sel.id] || layGet(sel.id); v.o = Math.max(0.2, Math.min(1, (v.o == null ? 1 : v.o) + d)); layApply(); laySave(); };
  hit($('lay-m'), () => size(-0.1)); hit($('lay-p'), () => size(0.1)); hit($('lay-om'), () => opac(-0.1)); hit($('lay-op'), () => opac(0.1));
  hit($('lay-mv'), () => { bar().classList.toggle('lay-bot'); });   // v489: the editor bar can jump to the bottom so it never covers the button you want to move
  hit($('lay-rot'), () => { if (!sel) { gtoast('Tap a button first'); return; } if (sel.id !== 'scope-zoom') { gtoast('ROTATE is for the scope + / - buttons'); return; } const v = LAY[sel.id] = LAY[sel.id] || { x: 0, y: 0, s: 1 }; v.h = !v.h; layApply(); laySave(); });   // v500: the scope +/- can lie flat (horizontal) or stand (vertical)
  hit($('lay-rm'), () => {   // v812: REMOVE a button you never use (saved on THIS device only, like the rest of the layout); tap it again to bring it back
    if (!sel) { gtoast('Tap a button first'); return; } if (sel.id === 'joy') { gtoast('The MOVE stick cannot be removed'); return; }
    const v = LAY[sel.id] = LAY[sel.id] || layGet(sel.id); v.hide = !v.hide; layApply(); laySave(); rmLab(); gtoast(v.hide ? 'Button removed - it stays here in the editor so you can RESTORE it' : 'Button restored');
  });
  hit($('lay-r'), () => { LAY = {}; laySave(); layApply(); mark(null); });
  let prev = null;   /* v594: CUSTOMIZE outside a match (lobby, home, any page): the match buttons are shown over a dark backdrop for editing; DONE puts the page back exactly as it was */
  const prevOff = () => { if (!prev) return; const p = prev; prev = null; const b = document.body; b.classList.remove('lay-prev'); for (const c of p.cls) b.classList.remove(c); if (p.hud) $('hud').classList.add('hidden'); if (p.dummy) [].concat(p.dummy).forEach((d) => d.remove()); for (const sc of p.scr) sc.classList.add('active'); layApply(); return p.from; };
  const stop = () => { document.body.classList.remove('btn-edit'); bar().classList.add('hidden'); mark(null); drag = null; const f = prevOff(); openSettings(f || 'pause', 'ctrl'); };
  hit($('lay-d'), stop);
  $('set-cust').onclick = () => { A.sfx.click();
    if (!(race && !race.over)) {   /* v594: works on every page: no match needed */
      const b = document.body, from = setFrom || 'title'; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
      closeSettings(); prev = { from, cls: [], scr: [...document.querySelectorAll('.screen.active')], hud: $('hud').classList.contains('hidden'), dummy: null };
      for (const c of ['touch', 'in-race', 'city-mode', 'jang-mode', 'jang-fight']) if (!b.classList.contains(c)) { b.classList.add(c); prev.cls.push(c); }
      for (const sc of prev.scr) sc.classList.remove('active'); $('hud').classList.remove('hidden');
      prev.dummy = []; if (!$('c-bag')) { const d = document.createElement('button'); d.id = 'c-bag'; d.type = 'button'; d.setAttribute('aria-label', 'Backpack'); d.innerHTML = '\u{1F392}'; b.appendChild(d); prev.dummy.push(d); }
      if (!$('c-jetbtn')) { const d = document.createElement('button'); d.id = 'c-jetbtn'; d.type = 'button'; d.setAttribute('aria-label', 'Jetpack'); d.innerHTML = '<b>JET</b>'; d.style.cssText = 'position:fixed;right:var(--pad-x,max(18px,3vw));top:24%;z-index:46;display:none;align-items:center;justify-content:center;width:var(--pad-size,clamp(62px,16vmin,92px));height:var(--pad-size,clamp(62px,16vmin,92px));border-radius:50%;border:3px solid #ffb347;background:rgba(60,40,20,.78);color:#fff;font:900 14px system-ui,sans-serif;touch-action:none'; b.appendChild(d); prev.dummy.push(d); }   /* v661: the JET button can be moved / resized / faded like the others (it is only built during a match, so the editor outside a match shows a stand-in) */
      b.classList.add('lay-prev', 'btn-edit'); layApply(); setTimeout(layApply, 60); setTimeout(layApply, 400); bar().classList.remove('hidden'); return;
    }
    const cs = race && race.mission && race.mission.cs; if (cs && cs.diveUI) cs.diveUI(false); try { if (cs && cs.jet && cs.jet.ensureHud) cs.jet.ensureHud(); } catch (e) { /* noop */ } layApply(); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} $('s-settings').classList.remove('active'); $('s-settings').classList.add('hidden'); document.body.classList.remove('set-open'); document.body.classList.add('btn-edit');   /* v247: mouse was pointer-locked to the game canvas so every click went to the canvas, not DONE */
   bar().classList.remove('hidden'); };
}
$('p-resume').onclick = () => { A.sfx.click(); closePause(); };
// touch: act on touchend itself (preventDefault also stops the synthesized click, so it cannot fire twice), so RESUME and the gear always answer a finger
$('p-resume').addEventListener('touchend', (e) => { e.preventDefault(); A.sfx.click(); closePause(); }, { passive: false });
$('b-gm').addEventListener('touchend', (e) => { e.preventDefault(); A.sfx.click(); if (race && race.menuOpen) closePause(); else if (race) openPause(); }, { passive: false });
$('p-sound').onclick = () => { A.initAudio(); toggleSound(); A.sfx.click(); };
$('p-gfx').onclick = () => { setGfxLevel(Q.low ? 'auto' : Q.pretty ? 'low' : 'pretty'); A.sfx.click(); };   // v610: the in-game button cycles BALANCED -> PRETTY -> SMOOTH
$('p-full').onclick = () => {
  const d = document, el = d.documentElement;
  try { if (!d.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }); else if (d.exitFullscreen && d.fullscreenElement) d.exitFullscreen(); } catch { /* not supported */ }
};
// ---- fullscreen button (Android / PC: real fullscreen + landscape lock; iPhone Safari has no fullscreen API -> "Add to Home Screen" hint, the installed app opens fullscreen)
{
  const d = document, el = d.documentElement, isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => window.navigator.standalone === true || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
  const isFull = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const sync = () => { document.body.classList.toggle('is-full', isFull()); document.body.classList.toggle('standalone', standalone()); };
  d.addEventListener('fullscreenchange', sync); d.addEventListener('webkitfullscreenchange', sync); sync();
  $('b-full').addEventListener('click', () => {
    try {
      if (isFull()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { const r = req.call(el, { navigationUI: 'hide' }); const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch { /* ignore */ } }; if (r && r.then) r.then(lock).catch(() => {}); else lock(); }
      else if (isIOS) { const h = $('ios-hint'); h.classList.remove('hidden'); h.onclick = () => h.classList.add('hidden'); setTimeout(() => h.classList.add('hidden'), 15000); }
    } catch { /* not supported */ }
  });
}
// v366: landscape only. Android / Chrome: the first touch goes fullscreen and locks the screen to landscape (even with auto-rotate off). iPhone Safari cannot lock or force rotation (Apple does not allow it), so in portrait a full-screen "turn your phone sideways" cover blocks everything and the match is paused until the phone is landscape.
{
  const d = document, isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const lockLand = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch { /* ignore */ } };
  const portrait = () => IS_TOUCH && innerHeight > innerWidth;
  if (IS_TOUCH) {
    const pb = d.createElement('div'); pb.id = 'portrait-block'; pb.innerHTML = '<div><svg viewBox="0 0 64 64" width="96" height="96" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="22" y="6" width="20" height="36" rx="3"/><path d="M14 52a22 22 0 0 0 36 0M50 52l-1-8M50 52l-8-1"/></svg><b>TURN YOUR PHONE SIDEWAYS</b><span>This game only plays in landscape.' + (isIOS ? ' Swipe down from the top-right corner and switch OFF the Portrait Orientation Lock.' : ' Turn ON Auto-rotate in your quick settings.') + '</span></div>'; d.body.appendChild(pb);
    const react = () => { if (portrait()) { if (race && !race.menuOpen && !race.over) { try { openPause(); } catch { /* ignore */ } } } else lockLand(); };
    addEventListener('resize', react); addEventListener('orientationchange', react);
    if (!isIOS) { const first = () => { const el = d.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen; try { if (req && !d.fullscreenElement && !d.webkitFullscreenElement) { const r = req.call(el, { navigationUI: 'hide' }); if (r && r.then) r.then(lockLand).catch(lockLand); else lockLand(); } else lockLand(); } catch { lockLand(); } }; d.addEventListener('pointerup', first, { once: true, capture: true }); }
    lockLand();
  }
}
{ const mm = $('minimap'), bw = $('bigmap-wrap'), bx = $('bigmap-x'), cv = $('bigmap'); let closedAt = 0, openedAt = 0;
  const open = () => { if (race && !race.over) { if (!race.jang) { keys.clear(); setSprintLock(false); touch.x = touch.y = 0; touch.jump = false; touch.sl = touch.sr = touch.gas = touch.brk = touch.hb = 0; touch.bs = 0; }   /* v481: in Jang the map does not take the controls away (PUBG) */ race.minimap.bigOpen(); race.toggleMap(true); openedAt = performance.now(); } };
  const close = () => { if (race && race.bigMapOpen) { race.toggleMap(false); closedAt = performance.now(); } };
  if (mm) mm.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (race && race.bigMapOpen && race.jang) { if (performance.now() - openedAt > 250) close(); return; }   /* v481 Jang: tap the small map again = close at once */ if (performance.now() - closedAt < (race && race.jang ? 250 : 600)) return; open(); });
  { const up = $('bigmap-unpin'); if (up) up.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (race && race.jang) { race.clearPin(); race.drawBigMap(); } }); }
  if (bx) bx.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (performance.now() - openedAt < 250) return; close(); });
  // the big map: drag = move, two fingers = pinch zoom, wheel / trackpad pinch = zoom, + - buttons; a plain tap closes it
  const ptrs = new Map(); let moved = 0, downAt = 0, multi = false, d0 = 0, z0 = 1;
  const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const two = () => { const a = [...ptrs.values()]; return a.length > 1 ? [Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2] : null; };
  if (bw) {
    bw.addEventListener('pointerdown', (e) => { if (e.target === bx || e.target.id === 'bigmap-unpin' || e.target.closest('#bigmap-zoom')) return; e.preventDefault(); try { bw.setPointerCapture(e.pointerId); } catch {}
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) { moved = 0; downAt = performance.now(); multi = false; } else { multi = true; const t = two(); d0 = t[0]; z0 = race && race.minimap.bz ? race.minimap.bz.z : 1; } });
    bw.addEventListener('pointermove', (e) => { const p = ptrs.get(e.pointerId); if (!p || !race) return; const mmap = race.minimap; e.preventDefault();
      const before = two(), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 1) mmap.bigPan(dx, dy);
      else if (before) { const t = two(), r = cv.getBoundingClientRect(); const want = z0 * t[0] / Math.max(10, d0), cur = mmap.bz.z; mmap.bigZoom(want / cur, t[1] - r.left, t[2] - r.top); mmap.bigPan(dx / 2, dy / 2); } });
    const up = (e) => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (!ptrs.size && !multi && moved < 10 && performance.now() - downAt < 450 && performance.now() - openedAt > 250 && race && race.bigMapOpen) { const mp = race.minimap, bz = mp.bz, [lx, ly] = local(e); if (bz && mp.bS && !race.jang) { const k = mp.bS / 1020 * bz.z; race.setWaypoint(bz.cx + (lx - mp.bS / 2) / k, bz.cz + (ly - mp.bS / 2) / k); race.drawBigMap(); } else if (bz && mp.bS && race.jang) { const k = mp.bS / mp.bW() * bz.z; race.setPin(bz.cx + (lx - mp.bS / 2) / k, bz.cz + (ly - mp.bS / 2) / k); race.drawBigMap(); } } };
    bw.addEventListener('pointerup', up); bw.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); });
    bw.addEventListener('wheel', (e) => { if (!race || !race.bigMapOpen) return; e.preventDefault(); const [x, y] = local(e); race.minimap.bigZoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)), x, y); }, { passive: false });
    for (const ev of ['gesturestart', 'gesturechange']) bw.addEventListener(ev, (e) => e.preventDefault(), { passive: false });   // iOS Safari: no page zoom while pinching the map
  }
  const zb = (id, f) => { const el = $(id); if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (race) race.minimap.bigZoom(f, race.minimap.bS / 2, race.minimap.bS / 2); }); };
  zb('bz-in', 1.5); zb('bz-out', 1 / 1.5); }
$('p-retry').onclick = () => { A.sfx.click(); const l = app.level, j = race && race.jang; $('pause').classList.add('hidden'); if (race) race.menuOpen = false; if (j) startJang(); else startSingle(l); };
$('p-quit').onclick = () => { A.sfx.back(); $('pause').classList.add('hidden'); leaveToTitle(); };

// ------------------------------------------------------------------ boot
async function boot() {
  await ensureFont();
  stage = new Stage();
  thumbs = ['', '', '', '', 'img/sk4.png', 'img/sk5.png', 'img/sk6.png', 'img/sk7.png', 'img/sk8.png', 'img/sk9.png', 'img/sk10.png'];
  makeThumbs().then((t) => { thumbs = t.concat(thumbs.slice(4)); document.querySelectorAll('.card[data-id] img').forEach((im) => { const u = t[+im.parentNode.dataset.id]; if (u) im.src = u; }); }).catch((e) => console.error(e));
  resize();
  stage.setTitle();
  show('title');

  $('b-single').onclick = () => { A.initAudio(); A.startMusic(99); A.sfx.click(); openProfile('single'); };
  $('b-multi').onclick = () => { A.initAudio(); A.startMusic(99); A.sfx.click(); openProfile('multi'); };
  const JHELP = [['joy', 'MOVE', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the left stick', 'Drag the stick all the way up onto the SPRINT button and let go: you keep sprinting (locked). Touch the stick again to stop. Everything else on the screen turns the camera.', '🕹'], ['look', 'LOOK', 'Mouse, or drag the right side of the screen', '', '👁'], ['fire', 'FIRE', 'Left click, or the big fire button', 'Tap to shoot. Hold for automatic guns.', '🔫'],
    ['a-aim', 'AIM', 'Right mouse', 'Look through the sights: more accurate, slower. Telescope scopes zoom.'], ['a-jump', 'JUMP', '<kbd>SPACE</kbd>', 'Climb over low walls and boxes.'], ['a-crouch', 'CROUCH', '<kbd>Z</kbd>', 'Smaller and harder to hit.'], ['a-prone', 'PRONE', '<kbd>X</kbd> / <kbd>CTRL</kbd>', 'Lie down: the hardest to hit.'],
    ['a-gl', 'GRENADE LAUNCHER', '<kbd>Y</kbd>', 'Rifles only (AK / AK-49 / M4): switches the rifle between BULLETS and GRENADES. FIRE then shoots a grenade (it uses the grenades in your bag, one every 2.5 s, and blows up 1.5 s after it leaves the barrel). Tap again for bullets.'], ['a-reload', 'RELOAD', '<kbd>R</kbd>', 'Reloads by itself when the magazine is empty.'], ['a-fmode', 'FIRE MODE', '<kbd>B</kbd> or the chip above each gun slot', 'Phone: tap SINGLE / AUTO above a gun slot to switch that gun (each gun keeps its own mode). Guns without auto stay single.'], ['a-weapon', 'SWAP WEAPON', '<kbd>V</kbd> or the number slots 1 2 3', 'Tap a gun slot to take that gun out.', '🔄'], ['x', 'MEDIC  +', 'The + button (laptop: <kbd>6</kbd> <kbd>7</kbd> <kbd>8</kbd>)', 'TAP = use the right healing item now. HOLD = the page with first aid, energy drink, painkillers and adrenaline. First aid heals up to 75; the others fill the yellow BOOST bar.', '➕'], ['x', 'GRENADES', 'The grenade button right of the guns (laptop: <kbd>3</kbd> <kbd>4</kbd> <kbd>5</kbd>)', 'TAP = take the chosen throwable in hand, then FIRE to throw. HOLD = pick grenade, smoke, molotov or steel shield.', '💣'], ['a-leanl', 'PEEK LEFT / RIGHT', '<kbd>Q</kbd> <kbd>E</kbd>', 'Look round a corner without stepping out (Q = left, E = right on a keyboard).'],
    ['x', 'TELESCOPE (Kar98)', 'Laptop: hold <kbd>RIGHT MOUSE</kbd> &bull; Phone: hold the AIM button', 'Hold the Kar98 and AIM to look through the scope. Zoom with the MOUSE WHEEL (laptop) or the + / &minus; buttons that appear on screen (phone). You need the SNIPER SCOPE item in your backpack: carry it and the Kar98 uses it by itself (no scope item = iron sights only). Let go of AIM to leave the scope.', '🎯'],
    ['x', 'BINOCULARS', 'Laptop: backpack &rarr; BINOCULARS or <kbd>0</kbd> &bull; Phone: backpack &rarr; BINOCULARS', 'Their own item (not the Kar98 scope): look far away through two round lenses. Tap it again (or <kbd>0</kbd>) to put it away. Zoom with the mouse wheel / the + / &minus; buttons. Open the backpack with the bag button (laptop <kbd>I</kbd>).', '🔭'],
    ['c-bag', 'BACKPACK', 'The bag button', 'Pick up loot near you, choose what to take, use medicine, drop things.', '🎒'], ['vc-mic', 'VOICE CHAT', '<kbd>T</kbd> talk · <kbd>L</kbd> speaker', 'In a team room: T switches your mic on / off, L mutes / unmutes the speaker. Works in the team lobby too. On a phone use the mic and speaker buttons.', '🎙'], ['x', 'MAP, MENU', '<kbd>M</kbd> map &bull; <kbd>ESC</kbd> menu', 'Falls hurt: the higher you drop from (roof, tower, ledge), the more damage. Use stairs and ladders.', '🪂']];
  const openHelp = (jang) => {
    document.body.classList.toggle('helpjang', !!jang);
    if (jang) { const g = $('jang-help'); g.innerHTML = JHELP.map(([id, nm, key, ds, em]) => { const el = document.getElementById(id), sv = el && el.querySelector && el.querySelector('svg'); const ic = em || (sv ? sv.outerHTML : nm[0]); return '<div class="gr"><span class="gi">' + ic + '</span><div><b>' + nm + '</b><small>' + key + (ds ? '<br>' + ds : '') + '</small></div></div>'; }).join(''); }
    $('s-help').classList.remove('hidden'); $('s-help').classList.add('active'); $('s-help').scrollTop = 0; };
  $('b-help').onclick = () => { A.initAudio(); A.sfx.click(); openHelp(true); };   /* v592: the home-screen HOW TO PLAY shows the Jang guide (icon + key for every button); GTA keeps its own list from its pause menu CONTROLS */
  $('p-help').onclick = () => { A.sfx.click(); openHelp(!!(race && race.jang)); };
  { const so = () => { A.initAudio(); A.sfx.click(); $('s-about').classList.remove('hidden'); $('s-about').classList.add('active'); }; $('b-dev').onclick = so; $('b-dev').addEventListener('touchend', (e) => { e.preventDefault(); so(); }); $('b-about-close').onclick = () => { A.sfx.back(); $('s-about').classList.remove('active'); $('s-about').classList.add('hidden'); }; }
  $('b-help-close').onclick = () => { A.sfx.back(); document.body.classList.remove('helpjang'); $('s-help').classList.remove('active'); $('s-help').classList.add('hidden'); };
  A.setCommentary(OPT.punjabi !== false);
  document.querySelectorAll('#quick .qrow, #quick2 .qrow, #quick4 .qrow').forEach((row) => {
    const k = row.dataset.k, paint = () => row.classList.toggle('on', !!OPT[k]); paint();
    row.onclick = () => { A.initAudio(); if (k === 'autoAim' && aaLocked()) { A.sfx.back && A.sfx.back(); if (race) race.toast('AUTO AIM IS LOCKED OFF: 2 OR MORE TEAMS'); return; } A.sfx.click(); OPT[k] = !OPT[k]; saveOpts(); if (k === 'punjabi') A.setCommentary(OPT.punjabi); document.querySelectorAll('.qrow[data-k]').forEach((r) => r.classList.toggle('on', !!OPT[r.dataset.k])); };
  });
  setInterval(() => document.body.classList.toggle('guest-room', !!(app.room && app.room.hostId !== app.myId)), 500);   // v331: only the room HOST sees the bot difficulty switch
  { const sd = document.getElementById('solo-dsel'); if (sd) sd.querySelectorAll('button').forEach((b) => { const sm = b.querySelector('small'); if (sm) sm.textContent = cmbBotCount(b.dataset.d, IS_TOUCH) + ' bots'; }); }   // v489: the Solo menu shows how many bots each level has (phones fewer)
window.__paintDiff = function () { const d = OPT.diff || 'medium'; document.querySelectorAll('.dsel:not(.qsel)').forEach((e) => { e.dataset.lv = d; const bd = e.querySelector('.db'); if (bd) bd.textContent = d === 'vhard' ? 'VERY HARD' : d.toUpperCase(); e.querySelectorAll('button[data-d]').forEach((b) => b.classList.toggle('on', b.dataset.d === d)); }); };   /* v833/v852: BOT DIFFICULTY card: big header + level badge (colour by level) */
window.__paintSq = function (q) { q = q || OPT.sq || 'off'; document.querySelectorAll('.qsel').forEach((e) => { e.dataset.st = q === 'off' ? 'off' : 'on'; const bd = e.querySelector('.qb'); if (bd) bd.textContent = q === 'off' ? 'OFF' : 'ON'; const tg = e.querySelector('.qtog'); if (tg) tg.setAttribute('aria-pressed', q === 'off' ? 'false' : 'true'); e.querySelectorAll('button[data-q]').forEach((b) => { b.classList.toggle('on', b.dataset.q === q); b.classList.toggle('lock', q === 'off'); b.setAttribute('aria-disabled', q === 'off' ? 'true' : 'false'); }); const al = e.querySelector('.qally'); if (al) { const on = !!OPT.sqa && q !== 'off'; al.classList.toggle('on', on); al.classList.toggle('lock', q === 'off'); al.setAttribute('aria-pressed', on ? 'true' : 'false'); const qa = al.querySelector('.qa'); if (qa) qa.textContent = on ? 'ON' : 'OFF'; } }); };   /* v832: AI SQUAD = one big switch (off = red, on = green) + 3 levels that stay greyed out until the switch is on */
  { const paintD = () => window.__paintDiff(); paintD();   // v331: BOT DIFFICULTY
    { const paintQ = () => window.__paintSq(); paintQ();   /* v829: AI SQUAD (Science-Daan) switch: off / easy / hard / very hard */
      const sqSet = (q) => { if (app.room && app.room.hostId !== app.myId) { race && race.toast && race.toast('Only the HOST can change the AI SQUAD'); return; } A.initAudio(); A.sfx.click(); if (q !== 'off') OPT.sqL = q; OPT.sq = q; saveOpts(); paintQ(); setTimeout(paintQ, 0); if (app.room && app.net) app.net.send({ t: 'csq', q: OPT.sq }); if (race && race.toast) race.toast(q === 'off' ? 'AI SQUAD: OFF' : 'AI SQUAD: ON \u2022 ' + q.toUpperCase().replace('VHARD', 'VERY HARD')); };
      document.querySelectorAll('.qsel .qtog').forEach((b) => { b.onclick = () => sqSet((OPT.sq || 'off') === 'off' ? (OPT.sqL || 'hard') : 'off'); });   /* v832: the big AI SQUAD button switches the squad on (last level, HARD the first time) / off */
      document.querySelectorAll('.qsel .qally').forEach((b) => { b.onclick = () => { if (app.room && app.room.hostId !== app.myId) { race && race.toast && race.toast('Only the HOST can change the ALLIANCE'); return; } if ((OPT.sq || 'off') === 'off') { A.initAudio(); A.sfx.back && A.sfx.back(); race && race.toast && race.toast('Tap AI SQUAD first to turn it ON'); return; } A.initAudio(); A.sfx.click(); OPT.sqa = !OPT.sqa; saveOpts(); paintQ(); if (app.room && app.net) app.net.send({ t: 'csqa', a: !!OPT.sqa }); if (race && race.toast) race.toast(OPT.sqa ? 'ALLIANCE ON: squad + bots hunt only YOU' : 'ALLIANCE OFF: squad and bots fight each other'); }; });   /* v836 */
      document.querySelectorAll('.qsel button[data-q]').forEach((b) => { b.onclick = () => { if ((OPT.sq || 'off') === 'off') { A.initAudio(); A.sfx.back && A.sfx.back(); race && race.toast && race.toast('Tap AI SQUAD first to turn it ON'); return; } sqSet(b.dataset.q); }; }); }
    document.querySelectorAll('.dsel:not(.qsel) button').forEach((b) => { b.onclick = () => { if (app.room && app.room.hostId !== app.myId) { race && race.toast && race.toast('Only the HOST can change bot difficulty'); return; } A.initAudio(); A.sfx.click(); OPT.diff = b.dataset.d; saveOpts(); paintD(); if (app.room && app.net) app.net.send({ t: 'cdiff', d: OPT.diff }); const cs = race && race.mission && race.mission.cs; if (cs && cs.on && cs.setBotDiff) cs.setBotDiff(); if (race && race.toast) race.toast('BOTS: ' + OPT.diff.toUpperCase()); }; }); }
  { const HRS = { morning: 8, noon: 12, afternoon: 17, night: 23 };
    const paintT = () => { document.querySelectorAll('#tsel button').forEach((b) => b.classList.toggle('on', b.dataset.t === OPT.time)); document.querySelectorAll('#hsel button').forEach((b) => b.classList.toggle('on', b.dataset.h === (OPT.haze || (IS_TOUCH ? 'normal' : 'clear')))); };
    window.applyTime = () => { if (race && race.dn) race.dn.setHour(OPT.time in HRS ? HRS[OPT.time] : null); };
    document.querySelectorAll('#tsel button').forEach((b) => { b.onclick = () => { A.sfx.click(); OPT.time = b.dataset.t; saveOpts(); window.applyTime(); paintT(); }; });
    document.querySelectorAll('#hsel button').forEach((b) => { b.onclick = () => { A.sfx.click(); OPT.haze = b.dataset.h; saveOpts(); if (race) race.setFar(); paintT(); }; });
    paintT(); }
  { const paintW = () => document.querySelectorAll('.wsel button').forEach((b) => b.classList.toggle('on', b.dataset.w === (OPT.weather || 'auto')));
    document.querySelectorAll('.wsel button').forEach((b) => { b.onclick = () => { A.sfx.click(); OPT.weather = b.dataset.w; saveOpts(); paintW(); }; });
    paintW(); }
  $('b-settings').onclick = () => { A.initAudio(); A.sfx.click(); openSettings('title'); };
  $('b-lobby-set').onclick = () => { A.initAudio(); A.sfx.click(); openSettings('lobby'); };
  $('b-settings-close').onclick = () => { A.sfx.back(); closeSettings(); };
  // volume sliders (title settings + pause menu): music and sound effects, remembered between visits
  { const V = A.getVolumes(), sl = (cls, v) => document.querySelectorAll(cls).forEach((e) => { e.value = Math.round(v * 100); });
    sl('.vol-m', V.music); sl('.vol-s', V.sfx);
    for (const [c, k] of [['.sens-x', 'sx'], ['.sens-y', 'sy'], ['.sens-s', 'ss']]) document.querySelectorAll(c).forEach((e) => { e.value = Math.round((OPT[k] || (k === 'sy' ? 0.6 : 1)) * 100); e.oninput = () => { OPT[k] = e.value / 100; saveOpts(); document.querySelectorAll(c).forEach((q) => { q.value = e.value; }); }; });   // v237: camera speed (turn / up-down) for every player, laptop and phone
    { const paintSk = () => { document.querySelectorAll('.sens-k').forEach((e) => { const v = Math.round((OPT.sk && OPT.sk[e.dataset.k]) || 100); e.value = v; const l = document.querySelector('.sens-v[data-k="' + e.dataset.k + '"]'); if (l) l.textContent = v + '%'; }); };   // v787: PUBG-style per-view camera sensitivity
      document.querySelectorAll('.sens-k').forEach((e) => { e.oninput = () => { OPT.sk = OPT.sk || {}; OPT.sk[e.dataset.k] = +e.value; saveOpts(); const l = document.querySelector('.sens-v[data-k="' + e.dataset.k + '"]'); if (l) l.textContent = e.value + '%'; }; touchSlider(e); });
      const rs = document.getElementById('sens-reset'); if (rs) rs.onclick = () => { A.sfx.click(); OPT.sk = {}; saveOpts(); paintSk(); }; paintSk(); }
    document.querySelectorAll('.vol-m').forEach((e) => { e.oninput = () => { A.initAudio(); A.setMusicVolume(e.value / 100); sl('.vol-m', e.value / 100); }; });
    document.querySelectorAll('.vol-m, .vol-s').forEach(touchSlider);
    document.querySelectorAll('.vol-s').forEach((e) => { e.oninput = () => { A.initAudio(); A.setSfxVolume(e.value / 100); sl('.vol-s', e.value / 100); }; e.onchange = () => A.sfx.shot(0, 0.5); }); }
  // v373: CROSSHAIR size + color (Settings > Controls): CSS variables read by #xhair and the preview
  { const applyXh = () => { const r = document.documentElement.style, sz = Math.max(50, Math.min(200, +OPT.xhSize || 100)); r.setProperty('--xhs', String(sz / 100)); r.setProperty('--xcu', /^#[0-9a-f]{6}$/i.test(OPT.xhColor || '') ? OPT.xhColor : '#ffffff'); document.querySelectorAll('#xh-col button').forEach((b) => b.classList.toggle('on', b.dataset.c === OPT.xhColor)); const sl = document.getElementById('xh-size'); if (sl) sl.value = sz; };
    window.phApplyXh = applyXh; applyXh();
    const sl = document.getElementById('xh-size'); if (sl) sl.oninput = () => { OPT.xhSize = +sl.value; saveOpts(); applyXh(); };
    document.querySelectorAll('#xh-col button').forEach((b) => { b.onclick = () => { A.sfx.click(); OPT.xhColor = b.dataset.c; saveOpts(); applyXh(); }; }); }
  // music on the title page: start loading at once; browsers only let sound play after the first tap / key, so unlock on it
  A.initAudio(); A.startMusic(99);
  { const un = () => { A.initAudio(); if (!app.screen || app.screen === 'title' || app.screen === 'profile') A.startMusic(99); for (const ev of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(ev, un, true); }; for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, un, true); }
  $('b-profile-back').onclick = () => { A.sfx.back(); stage.setTitle(); show('title'); };
  $('b-go-gta').onclick = () => { A.initAudio(); A.startMusic(99); A.sfx.click(); homeMode('gta'); };
  $('b-home-back').onclick = () => { A.sfx.back(); homeMode('home'); };
  { const t = $('s-title'); for (const [id, g] of [['b-go-gta', true], ['b-go-jang', false]]) { const e = $(id); if (!e) continue; const f = () => t.classList.toggle('hl-g', g); e.addEventListener('mouseenter', f); e.addEventListener('focus', f); e.addEventListener('touchstart', f, { passive: true }); } }   // v190: the big background follows the card you point at
// v473: Android: the first time, Jang asks to download all its files into the phone (about 20 MB, once); after that it starts from the phone's storage
// v623: INSTALL CARD (once per phone, after Jang is opened, never in a match): Android Chrome shows its own install sheet through the saved beforeinstallprompt event; iPhone / iPad Safari has no install API, so the card shows the Share -> Add to Home Screen steps. Installed = fullscreen, and the phone keeps the game data.
/* v838 INSTALL APP: every time Haris Games is opened in a browser (first visit, or after the home-screen app was deleted) on an Android phone, iPhone / iPad (and any browser Chrome / Edge offers the install to) a card offers the app; "Not now" hides it for this visit only, and a small INSTALL APP pill stays on the home page. Installed (fullscreen) = nothing is shown. */
let installEv = null;
const instStandalone = () => window.navigator.standalone === true || (window.matchMedia && (window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches || (window.matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement && !document.webkitFullscreenElement)));   /* the installed app = standalone, or fullscreen WITHOUT the browser's own fullscreen (the first touch on Android makes the page fullscreen, the install offer must stay) */
const instCan = () => !instStandalone() && (IS_ANDROID || IS_IOS || !!installEv);
const instNo = () => { try { return sessionStorage.getItem('ph_inst_no') === '1'; } catch (e) { return false; } };
const instRender = () => { try {
  const pill = document.getElementById('inst-pill'); if (pill) pill.style.display = instCan() ? '' : 'none';
  const c = document.getElementById('inst-card'); if (!c) return;
  const x = '<button id="inst-no" type="button">Not now</button>', ua = navigator.userAgent || '', sf = IS_IOS && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (installEv) c.innerHTML = '<b>INSTALL HARIS GAMES</b>Get the app on your device: it opens fullscreen like a real app and keeps its downloaded data.<div class="ib"><button id="inst-go" type="button">INSTALL APP</button>' + x + '</div>';
  else if (/FBAN|FBAV|FB_IAB|Instagram|Snapchat|TikTok|musical_ly|MicroMessenger|Line\/|Twitter|; wv\)|GSA\//i.test(ua)) c.innerHTML = '<b>OPEN IN YOUR BROWSER FIRST</b>You opened this link inside another app (WhatsApp, Facebook, Instagram...). Tap its <i>&#8942;</i> or <i>...</i> menu and choose <i>Open in Chrome</i> (Android) or <i>Open in Safari</i> (iPhone). Then come back to this card to install.<div class="ib">' + x + '</div>';   /* v860: in-app browsers cannot install */
  else if (IS_IOS) c.innerHTML = '<b>GET THE HARIS GAMES APP</b>1. Tap the <i>Share</i> button <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/></svg> ' + (sf ? 'at the bottom of Safari' : 'of your browser (or open this page in Safari)') + '<br>2. Choose <i>Add to Home Screen</i><br>3. Open it from your home screen: fullscreen, like an app.<div class="ib">' + x + '</div>';
  else c.innerHTML = '<b>GET THE HARIS GAMES APP</b>Tap the <i>&#8942; menu</i> of your browser (Chrome: top right; Samsung Internet: bottom right <i>&#9776;</i>), then <i>Install app</i> or <i>Add to Home screen</i>. If you cannot find it, open this page in Chrome. It opens fullscreen like a real app and keeps its saved game data.<div class="ib">' + x + '</div>';
  const no = c.querySelector('#inst-no'); if (no) no.onclick = () => { try { sessionStorage.setItem('ph_inst_no', '1'); } catch (e) { /* ok */ } c.remove(); };
  const go = c.querySelector('#inst-go'); if (go) go.onclick = async () => { try { installEv.prompt(); await installEv.userChoice; } catch (e2) { /* cancelled */ } installEv = null; c.remove(); instRender(); };
} catch (e) { /* never break the menu */ } };
const instShow = () => { try { if (!instCan() || document.getElementById('inst-card') || document.body.classList.contains('in-race')) return; const c = document.createElement('div'); c.id = 'inst-card'; document.body.appendChild(c); instRender(); } catch (e) { /* ok */ } };
try {
  const pill = document.createElement('button'); pill.id = 'inst-pill'; pill.type = 'button'; pill.textContent = '⬇ INSTALL APP'; pill.style.display = 'none'; document.body.appendChild(pill);
  pill.onclick = async () => { try { sessionStorage.removeItem('ph_inst_no'); } catch (e) { /* ok */ } if (installEv && !document.getElementById('inst-card')) { try { installEv.prompt(); await installEv.userChoice; } catch (e2) { /* cancelled */ } installEv = null; instRender(); } else { const o = document.getElementById('inst-card'); if (o) o.remove(); instShow(); } };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; instRender(); if (!instNo()) instShow(); });
  window.addEventListener('appinstalled', () => { installEv = null; const c = document.getElementById('inst-card'); if (c) c.remove(); instRender(); });
  document.addEventListener('fullscreenchange', instRender); document.addEventListener('webkitfullscreenchange', instRender);
  instRender(); setTimeout(() => { if (!instNo()) instShow(); instRender(); }, 1500);
} catch (e) { /* no install events */ }
const openJangMenu = () => { $('b-combat').onclick(); };
const packAsk = () => {   /* v860: the FIRST time on any device the game data downloads by itself (no tap, no Skip) with a progress bar, everything (soldiers, guns, items, buildings, animations, sounds, pictures) and is kept on the device; only after a failed download a PLAY ANYWAY button appears. Jang files only (the list from the server leaves the GTA files out). */
  const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(5,8,14,.96);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;color:#fff;text-align:center;padding:16px';
  o.innerHTML = '<div style="max-width:440px;width:100%"><div style="font-size:26px;font-weight:900;letter-spacing:1px;color:#ff9a3c">DOWNLOADING JANG GAME DATA</div><div id="pk-t" style="margin:10px 0 14px;font-size:14px;opacity:.92">First time on this device: all soldiers, guns, items, buildings, animations, sounds and pictures are saved on your device <b>once</b>. After that Jang opens fast and only needs the internet for the match. Keep this page open (Wi-Fi is best).</div><div id="pk-b" style="height:16px;border-radius:8px;background:#222;overflow:hidden"><div id="pk-f" style="height:100%;width:0;background:#ff9a3c;transition:width .3s"></div></div><div id="pk-n" style="margin-top:6px;font-size:13px;font-weight:700">Starting...</div><button id="pk-go" style="display:none;margin-top:14px;padding:12px 26px;font-size:17px;font-weight:800;border:0;border-radius:10px;background:#ff9a3c;color:#111">TRY AGAIN</button> <button id="pk-skip" style="display:none;margin-top:14px;padding:12px 18px;font-size:14px;border:0;border-radius:10px;background:#333;color:#ddd">PLAY ANYWAY</button></div>';
  document.body.appendChild(o); const g = (id) => o.querySelector('#' + id); let busy = false;
  g('pk-skip').onclick = () => { if (busy) return; o.remove(); openJangMenu(); };
  const run = async () => {
    if (busy) return; busy = true; g('pk-go').style.display = 'none'; g('pk-skip').style.display = 'none'; g('pk-t').style.color = '';
    try {
      const info = await packInfo(), mb = Math.round(info.bytes / 1048576); g('pk-n').textContent = '0% of ' + mb + ' MB';
      await downloadPack(info, (p, bad) => { g('pk-f').style.width = Math.round(p * 100) + '%'; g('pk-n').textContent = Math.round(p * 100) + '% of ' + mb + ' MB' + (bad ? ' (retrying ' + bad + ' file' + (bad > 1 ? 's' : '') + ')' : ''); }, { workers: 5 });
      g('pk-f').style.width = '100%'; g('pk-n').textContent = '100% - READY'; g('pk-t').textContent = 'All game data is saved on your device. Starting Jang...'; setTimeout(() => { o.remove(); openJangMenu(); }, 900);
    } catch (e) { busy = false; g('pk-go').style.display = ''; g('pk-skip').style.display = ''; g('pk-n').textContent = 'Stopped'; g('pk-t').textContent = 'The download stopped (network). TRY AGAIN continues where it stopped, or PLAY ANYWAY (the missing files load while you play).'; g('pk-t').style.color = '#ffd23f'; }
  };
  g('pk-go').onclick = run; run();
};
const jangNext = () => { if (packSupported() && !packDone() && !/[?&]nopack=1/.test(location.search)) packAsk(); else openJangMenu(); };   /* v860: every new device (phone, tablet, laptop); a device with only part of the pack finishes it here too */
/* v633 CHOOSE YOUR MAP: tapping JANG shows two big cards, DEFAULT MAP and GOJRA MAP. The whole map is built when the page loads, so a different choice is saved and the page reloads once, then the Jang menu opens by itself. v638: team up works on Gojra too (the server runs a Gojra room in its own worker thread; a room plays the map its creator picked). */
const mapAsk = (then, mode, label) => {
  if (document.getElementById('map-ask')) return;
  const o = document.createElement('div'); o.id = 'map-ask'; o.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(5,8,14,.95);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:system-ui,Segoe UI,Arial,sans-serif;color:#fff;text-align:center;padding:14px;overflow:auto;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility';
  /* v658: the two map cards fit ANY screen. The old fixed sizes (36 px title, 28 px name, 16 px text, a 3:2 picture at full card width) needed scrolling on a phone held sideways (390 px high) and pushed the cards off a narrow portrait phone; now the picture, the texts and the gaps scale with the screen height / width and both cards sit side by side whenever the screen is wider than tall. Laptop / tablet look is unchanged. */
  if (!document.getElementById('map-ask-css')) { const st = document.createElement('style'); st.id = 'map-ask-css'; st.textContent = '#map-ask{padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))!important}#map-ask .mk-ttl{font:600 36px system-ui,Segoe UI,Arial,sans-serif;letter-spacing:3px}#map-ask .mk-lab{font:700 18px system-ui,Segoe UI,Arial,sans-serif;letter-spacing:2px;color:#ffd23a;margin-top:-6px}#map-ask .mk-row{display:flex;flex-wrap:wrap;gap:14px;justify-content:center;width:min(900px,96vw)}#map-ask .mk-nm{margin:12px auto 8px;width:86%;box-sizing:border-box;padding:6px 10px;border-radius:10px;background:#ffd23a;color:#000;font:600 28px/1.15 system-ui,Segoe UI,Arial,sans-serif;letter-spacing:2px;white-space:nowrap}#map-ask .mk-sub{font:600 16px/1.4 system-ui,Segoe UI,Arial,sans-serif;color:#e3e9f3}#map-ask .mk-tag{margin-top:8px;font:800 14px system-ui,Segoe UI,Arial,sans-serif}'
    + '@media (max-height:600px){#map-ask{gap:6px!important;justify-content:center}#map-ask .mk-ttl{font-size:clamp(15px,5.2vh,26px);letter-spacing:2px}#map-ask .mk-lab{font-size:clamp(11px,3.4vh,15px);margin-top:-2px}#map-ask .mk-row{flex-wrap:nowrap;gap:10px;width:min(980px,98vw)}#map-ask .mk-row>button{flex:1 1 0!important;min-width:0!important;max-width:none!important;padding:6px!important;border-width:2px!important;border-radius:12px!important}#map-ask canvas,#map-ask .mk-pic{height:auto!important;width:auto!important;max-width:100%!important;max-height:34vh;aspect-ratio:3/2;margin:0 auto;border-radius:8px!important}#map-ask .mk-nm{margin:6px auto 4px;padding:3px 8px;font-size:clamp(13px,4.2vh,20px);letter-spacing:1px}#map-ask .mk-sub{font-size:clamp(9px,3vh,13px);line-height:1.25;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}#map-ask .mk-tag{margin-top:3px;font-size:clamp(9px,2.8vh,12px)}#map-x{padding:5px 18px!important}}'
    + '@media (max-width:700px) and (min-height:601px){#map-ask{gap:8px!important}#map-ask .mk-ttl{font-size:24px}#map-ask .mk-lab{font-size:13px}#map-ask .mk-row{flex-direction:column;flex-wrap:nowrap;gap:8px;width:96vw}#map-ask .mk-row>button{flex:0 0 auto!important;width:100%;max-width:none!important;min-width:0!important;padding:6px!important}#map-ask canvas,#map-ask .mk-pic{max-height:21vh;width:auto!important;max-width:100%!important;aspect-ratio:3/2;margin:0 auto;height:auto!important}#map-ask .mk-nm{margin:6px auto 4px;font-size:18px;padding:3px 8px}#map-ask .mk-sub{font-size:12px;line-height:1.3}#map-ask .mk-tag{margin-top:3px;font-size:11px}}'; document.head.appendChild(st); }

  const card = (id, name, sub, tag) => '<button data-m="' + id + '" style="flex:1 1 280px;max-width:420px;min-width:240px;border:3px solid ' + (id === MAPID ? '#ffb23c' : '#3a4658') + ';border-radius:16px;background:#101826;color:#fff;padding:10px;cursor:pointer;font:inherit;text-align:center"><img class="mk-pic" src="img/map-' + id + '.jpg" alt="" draggable="false" style="width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:10px;background:#7d9a4a;display:block" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'"><canvas data-p="' + id + '" width="1200" height="800" style="width:100%;border-radius:10px;background:#7d9a4a;display:none"></canvas><div class="mk-nm">' + name + '</div><div class="mk-sub">' + sub + '</div><div class="mk-tag" style="color:' + (id === MAPID ? '#7CFC9A' : '#8794a8') + '">' + tag + '</div></button>';
  o.innerHTML = '<div class="mk-ttl">CHOOSE YOUR MAP</div>' + (label ? '<div class="mk-lab">' + label + '</div>' : '') + '<div class="mk-row">'
    + card('default', 'DEFAULT MAP', 'Hills, a dry river, the military base, the farm and the towns. 600 x 600 m. Solo, team and online.', id0('default'))
    + card('gojra', 'GOJRA MAP', 'Our own city: Rahila Clinic (Sada Ghar), 20 shops under one roof, Jinnah Park, the mosque and the congested streets. 600 x 600 m. Solo and team up.', id0('gojra')) + '</div><button id="map-x" style="padding:9px 22px;border:0;border-radius:10px;background:#333;color:#ddd;font:700 14px system-ui">BACK</button>';
  function id0(i) { return i === MAPID ? 'PLAYING THIS MAP NOW' : 'TAP TO SWITCH (the game reloads once)'; }
  document.body.appendChild(o);
  try { const pv = (id) => { const cv = o.querySelector('canvas[data-p="' + id + '"]'), g = cv.getContext('2d'), W = 300, Hh = 200; g.scale(4, 4);   /* v636: the picture is drawn 4x bigger (1200 x 800) so it is sharp on a laptop / HD screen */
      if (id === 'gojra') { g.fillStyle = '#9fb26a'; g.fillRect(0, 0, W, Hh); const sx = (x) => W / 2 + x * 0.52, sz = (z) => Hh / 2 + z * 0.43 + 8; g.fillStyle = '#6fae62'; g.beginPath(); g.ellipse(sx(GJ.park.x), sz(GJ.park.z), GJ.park.rx * 0.52, GJ.park.rz * 0.43, 0, 0, 7); g.fill();
        g.strokeStyle = '#4a4d55'; g.lineCap = 'round'; for (const r of GJ.roads) { g.lineWidth = Math.max(1.2, r.w * 0.27); g.beginPath(); r.pts.forEach((p, i) => (i ? g.lineTo(sx(p[0]), sz(p[1])) : g.moveTo(sx(p[0]), sz(p[1])))); g.stroke(); }
        for (const l of GJ.lots) { g.fillStyle = l.baz ? '#e0a63a' : '#c98a6a'; g.fillRect(sx(l.x - l.w / 2), sz(l.z - l.d / 2), Math.max(2, l.w * 0.52), Math.max(2, l.d * 0.43)); }
        g.fillStyle = '#ffd24a'; g.fillRect(sx(GJ.shops.x - GJ.shops.w / 2), sz(GJ.shops.z - 4), GJ.shops.w * 0.52, 4); g.fillStyle = '#fff'; g.fillRect(sx(GJ.clinic[0] - 14), sz(GJ.clinic[1] - 10), 28 * 0.52, 20 * 0.43); g.fillStyle = '#1e8a5a'; g.fillRect(sx(GJ.mosque.x - 11), sz(GJ.mosque.z - 11), 22 * 0.52, 22 * 0.43); }
      else { const gr = g.createLinearGradient(0, 0, W, Hh); gr.addColorStop(0, '#8aa357'); gr.addColorStop(1, '#a8a25a'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh); g.fillStyle = '#7a6a52'; g.beginPath(); g.arc(238, 52, 44, 0, 7); g.fill(); g.fillStyle = '#8f8a78'; g.beginPath(); g.arc(238, 52, 22, 0, 7); g.fill();
        g.strokeStyle = '#6fa3c7'; g.lineWidth = 9; g.beginPath(); g.moveTo(70, 0); for (let y = 0; y <= Hh; y += 10) g.lineTo(70 + 22 * Math.sin(y * 0.05 + 0.6), y); g.stroke(); g.strokeStyle = '#4a4d55'; g.lineWidth = 4; g.beginPath(); g.moveTo(150, 200); g.bezierCurveTo(140, 140, 150, 100, 210, 40); g.stroke(); g.beginPath(); g.moveTo(40, 110); g.lineTo(250, 120); g.stroke();
        g.fillStyle = '#c98a6a'; for (let i = 0; i < 26; i++) g.fillRect(100 + (i * 37) % 150, 60 + (i * 53) % 110, 9, 8); g.fillStyle = '#35603a'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 71) % 300, (i * 47) % 200, 3, 0, 7); g.fill(); } } };
    pv('default'); pv('gojra'); } catch (e) { /* the cards work without the previews */ }
  const close = () => { try { o.remove(); } catch (e) { /* gone */ } };
  o.querySelector('#map-x').onclick = () => { A.sfx.back && A.sfx.back(); close(); };
  for (const b of o.querySelectorAll('button[data-m]')) b.onclick = () => { const id = b.getAttribute('data-m'); try { A.sfx.click(); } catch (e) { /* no audio yet */ }
    if (id === MAPID) { close(); if (then) then(); return; }
    setMap(id); try { sessionStorage.setItem('ph_after_map', mode || '1'); } catch (e) { /* private mode: the menu just does not reopen */ }
    o.innerHTML = '<div style="font:900 26px Impact,Arial Black,sans-serif;letter-spacing:2px">LOADING ' + (id === 'gojra' ? 'GOJRA' : 'DEFAULT') + ' MAP...</div>'; setTimeout(() => location.reload(), 120); };
};
$('b-go-jang').onclick = jangNext;   /* v640: PUBG order - pick the MODE first (solo / team up ...), the map is asked after it */
try { const am = sessionStorage.getItem('ph_after_map'); if (am) { sessionStorage.removeItem('ph_after_map'); setTimeout(() => { try { if (am !== '1' && window.__runMode) { openJangMenu(); window.__runMode(am); } else jangNext(); } catch (e) { /* stay on the title screen */ } }, 500); } } catch (e) { /* no storage */ }
if (packSupported()) setTimeout(() => packQuietUpdate(() => !!race), 6000);   /* v860: after an update only the changed files are fetched, quietly (packQuietUpdate itself skips a phone that never started the pack) */
if (packSupported() && !packDone()) { const sm = $('b-go-jang').querySelector('small'); if (sm) sm.textContent = 'Tap to DOWNLOAD (once)'; }
  $('b-combat').onclick = () => { A.initAudio(); A.startMusic(99); A.sfx.click(); if (String(app.name || '').trim()) { app.mode = 'combat'; if (app.skin < 4) { app.skin = app.skin === 2 ? 8 : 4 + (app.skin % 4); app.char = app.skin % 4; } try { $('inp-name').value = app.name; } catch (e) { /* noop */ } show('cmb'); } else openProfile('combat'); };   /* v723: a player who already chose a name + soldier goes straight to the home lobby (first time: choose player) */
  /* v640: each mode runs through RUN[mode]. SOLO / SOLO+DROID / TEAM UP ask for the map first; training + guide are default-map only (a Gojra page switches itself back to the default map and then starts). */
  const RUN = {
    solo: () => { A.sfx.go(); app.combat = false; loadScreen.show('JANG', 'LOADING...'); localHall(() => startLater(() => startJang())); },
    sdroid: () => { A.sfx.go(); window.phSoloDroid = true; app.combat = false; loadScreen.show('JANG', 'LOADING...'); localHall(() => startLater(() => startJang())); },   // v461: solo with the INTELLIDROID teammate
    train: () => { A.sfx.go(); if (window.phGuide) window.phGuide.train = true; app.combat = false; loadScreen.show('JANG', 'LOADING...'); startLater(() => startJang()); },   // v442: TRAINING ROOM (level 1)
    guide: () => { A.sfx.go(); if (window.phGuide) { window.phGuide.replay(); window.phGuide.practice = true; } app.combat = false; loadScreen.show('JANG', 'LOADING...'); startLater(() => startJang()); },
    team: () => { A.sfx.click(); app.combat = true; openMp(); },
  };
  window.__runMode = (m) => { if (RUN[m]) RUN[m](); };
  const LABEL = { solo: 'PLAY SOLO', sdroid: 'SOLO + INTELLIDROID', team: 'TEAM UP' };
  /* v723 HOME LOBBY (PUBG order): the map, the mode and START are all on ONE screen. The three mode buttons only SELECT a mode (remembered); START runs it. The map is changed with the map card (the page reloads once if it is the other map and opens this lobby again). Training and How to play sit in the small row under START. */
  const HLM = ['solo', 'sdroid', 'team'], DIFFN = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD', vhard: 'VERY HARD' };
  const HLD = { solo: 'Drop in alone against the bots. Last one standing wins.', sdroid: 'You + a hard AI teammate (the dark maroon soldier). It flies, lands and fights with you.', team: 'Create or join a room with friends (up to 4 per team). The host picks the bot level in the lobby.' };
  /* v843 STEP BY STEP: the lobby first shows ONLY the three modes (SOLO / SOLO + AI / TEAM UP). The map, the bot / squad options and START appear AFTER the player has tapped a mode (kept for the rest of the visit, also after a map change reloads the page; BACK to the title starts again). */
  let hlPre = (() => { try { return sessionStorage.getItem('ph_hl_picked') !== '1'; } catch (e) { return false; } })();
  let hlMode = (() => { try { const m = localStorage.getItem('ph_hlmode'); return HLM.includes(m) ? m : 'solo'; } catch (e) { return 'solo'; } })();
  /* v781 SUPER FRIENDLY (iPhone only): one switch on the home lobby gives the iPhone player 6 lives in SOLO, SOLO + INTELLIDROID and TEAM UP (every death = drop in again from the plane). Hidden on every other device, and the flag is never set there. */
  let superF = (() => { try { return IS_IPHONE && localStorage.getItem('ph_superf') === '1'; } catch (e) { return false; } })();
  window.phSuperFriendly = IS_IPHONE && superF;
  const sfPaint = () => { try { const b = $('hl-sf'); b.style.display = IS_IPHONE ? '' : 'none'; b.classList.toggle('on', IS_IPHONE && superF); b.setAttribute('aria-pressed', IS_IPHONE && superF ? 'true' : 'false'); $('hl-sf-s').textContent = IS_IPHONE && superF ? 'ON \u00b7 6 LIVES' : 'OFF'; window.phSuperFriendly = IS_IPHONE && superF; } catch (e) { /* menu not built yet */ } };
  try { $('hl-sf').onclick = () => { if (!IS_IPHONE) return; A.sfx.click(); superF = !superF; try { localStorage.setItem('ph_superf', superF ? '1' : '0'); } catch (e) { /* private mode */ } sfPaint(); }; } catch (e) { /* noop */ }
  const hlPaint = window.__hlPaint = () => {
    sfPaint();
    try { $('hl-mname').textContent = GOJRA ? 'GOJRA MAP' : 'DEFAULT MAP'; const pic = $('hl-pic'); if (pic.dataset.m !== MAPID) { pic.dataset.m = MAPID; pic.style.display = ''; pic.onerror = () => { pic.style.display = 'none'; }; pic.src = 'img/map-' + MAPID + '.jpg'; }
      $('hl-name').textContent = String(app.name || 'PLAYER').toUpperCase();
      for (const m of HLM) { const b = $('b-cmb-' + m); b.classList.toggle('on', !hlPre && m === hlMode); b.setAttribute('aria-selected', !hlPre && m === hlMode ? 'true' : 'false'); }
      { const hp = $('s-cmb').querySelector('.panel.hl'); if (hp) hp.classList.toggle('pre', hlPre); }
      $('solo-dsel').classList.toggle('off', hlMode === 'team'); { const sq = $('solo-qsel'); if (sq) sq.style.display = hlMode === 'team' ? 'none' : ''; } $('hl-desc').textContent = hlPre ? 'First choose how you want to play: SOLO, SOLO + AI or TEAM UP. Then you pick the map and press START.' : HLD[hlMode];
      $('hl-start-t').textContent = hlMode === 'team' ? 'TEAM UP' : 'START';
      $('hl-start-s').textContent = hlMode === 'team' ? 'CREATE OR JOIN A ROOM NEXT' : (GOJRA ? 'GOJRA' : 'DEFAULT') + ' MAP \u00b7 ' + DIFFN[OPT.diff || 'medium'] + ' BOTS' + (hlMode === 'sdroid' ? ' \u00b7 + INTELLIDROID' : ''); } catch (e) { /* menu not built yet */ }
  };
  for (const m of HLM) $('b-cmb-' + m).onclick = () => { A.sfx.click(); const first = hlPre; hlMode = m; hlPre = false; try { localStorage.setItem('ph_hlmode', m); sessionStorage.setItem('ph_hl_picked', '1'); } catch (e) { /* private mode */ } hlPaint(); if (first) { const hp = $('s-cmb').querySelector('.panel.hl'); if (hp) { hp.classList.add('rev'); setTimeout(() => hp.classList.remove('rev'), 700); } } };
  $('b-cmb-start').onclick = () => { RUN[hlMode](); };
  $('hl-map').onclick = () => { A.sfx.click(); mapAsk(null, '1', 'CHOOSE YOUR MAP'); };
  $('hl-who').onclick = () => { A.sfx.click(); openProfile('combat'); };
  $('solo-dsel').addEventListener('click', () => setTimeout(hlPaint, 0));
  hlPaint();
  for (const m of ['train', 'guide']) $('b-cmb-' + m).onclick = () => { if (!GOJRA) { RUN[m](); return; } A.sfx.click(); setMap('default'); try { sessionStorage.setItem('ph_after_map', m); } catch (e) { /* private mode */ } loadScreen.show('JANG', 'SWITCHING TO THE DEFAULT MAP...'); setTimeout(() => location.reload(), 150); };
  $('b-cmb-back').onclick = () => { A.sfx.back(); hlPre = true; try { sessionStorage.removeItem('ph_hl_picked'); } catch (e) { /* ok */ } hlPaint(); stage.setTitle(); show('title'); };   /* v723: BACK leaves the lobby (the player is chosen once; CHANGE PLAYER is in the lobby) */
  $('b-profile-next').onclick = () => { if (!$('inp-name').value.trim().replace(/[<>&"']/g, '')) { A.sfx.back && A.sfx.back(); needField($('inp-name'), 'Enter your player name to continue'); return; } readName(); A.sfx.click(); if (app.mode === 'single') { A.sfx.go(); loadScreen.show('PUNJABI GTA', 'LOADING...'); requestAnimationFrame(() => setTimeout(() => startSingle(0), 40)); } else if (app.mode === 'combat') show('cmb'); else openMp(); };
  $('b-levels-back').onclick = () => { A.sfx.back(); openProfile('single'); };
  $('b-mp-back').onclick = () => { A.sfx.back(); stopJoin(); if (app.combat) show('cmb'); else openProfile('multi'); };
  $('b-create').onclick = () => { A.sfx.click(); mpAction('create'); };
  $('b-join').onclick = () => { A.sfx.click(); mpAction('join'); };
  $('b-leave').onclick = () => { A.sfx.back(); leaveToTitle(); };
  { const box = $('lobby-emotes'); if (box && !box.dataset.ok) { box.dataset.ok = 1; [['wave', 'WAVE'], ['hi', 'SAY HI'], ['salute', 'SALUTE'], ['cheer', 'CHEER'], ['dance', 'DANCE'], ['sad', 'SAD']].forEach(([g0, l]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pv-b'; b.textContent = l; b.onclick = () => { A.initAudio(); A.sfx.click(); const g = emotePick(g0); emoteClip(g).catch(() => {}).then(() => { const e = { g, until: stage.t + emoteLen(g) }; stage.emotes = stage.emotes || {}; stage.emotes[app.char] = e; stage.emotesId = stage.emotesId || {}; stage.emotesId[app.myId] = e; if (app.net && app.net.connected) app.net.send({ t: 'emote', g }); }); }; box.appendChild(b); }); } }
  $('b-shuffle').onclick = () => { if (app.room && app.room.hostId === app.myId) { A.sfx.click(); app.net.send({ t: 'tshuffle' }); } };
  $('b-start').onclick = () => { if (app.room && app.room.combat && (app.room.phase === 'race' || app.room.phase === 'countdown')) { A.sfx.click(); app.net.send({ t: 'spectate' }); return; }   /* v716 */
    if (app.room && app.room.hostId === app.myId) { if (app.room.combat && $('lobby-tbar') && $('lobby-tbar').style.display !== 'none' && !(app.room.teams || []).some((t) => t.ids.includes(app.myId))) { A.sfx.back && A.sfx.back(); needField($('lobby-tname'), 'Create your team first: type a team name, then tap CREATE TEAM'); return; } A.sfx.click(); app.net.send({ t: 'start' }); } };
  $('b-copy').onclick = async () => {
    const link = `${location.origin}${location.pathname}?room=${app.room ? app.room.code : ''}`;
    try { await navigator.clipboard.writeText(link); gtoast('Invite link copied!'); } catch { prompt('Copy this invite link:', link); }
  };

  const roomParam = new URLSearchParams(location.search).get('room');
  if (roomParam) { openProfile('multi'); gtoast('Pick your name & player, then CONTINUE and JOIN ROOM'); }

  $('loader').classList.add('done'); setTimeout(() => $('loader').remove(), 600);
  let last = performance.now(), bgLast = performance.now();
  // keeps the game (and our position packets) alive when this window is hidden / behind another one (e.g. two windows on one PC): a worker timer is not throttled
  try {
    const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
    wk.onmessage = () => {
      if (!race || !race.multi || race.paused) return;
      const nw = performance.now();
      if (nw - bgLast > 200) { const dt = Math.min(0.25, (nw - bgLast) / 1000); bgLast = nw; last = nw; race.update(dt); } // frames stopped: advance the game from here
      else if (nw - (race.lastSend || 0) > 100) race.sendSnap();
    };
  } catch { /* no workers: fine */ }
  /* v679: DIAGNOSTICS for laptops: how long the GAME CODE takes (upd), how long the DRAWING commands take on the processor (draw), and how long the GRAPHICS CHIP really needs (gpu, when the browser allows the timer) - so one screenshot tells which of the three is the slow one */
  const GQ = (() => { try { const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); return ext ? { gl, ext, cur: null, pend: [] } : null; } catch { return null; } })();
  const gpuBegin = () => { if (!GQ || GQ.cur || GQ.pend.length > 3) return; try { GQ.cur = GQ.gl.createQuery(); GQ.gl.beginQuery(GQ.ext.TIME_ELAPSED_EXT, GQ.cur); } catch { GQ.cur = null; } };
  const gpuEnd = () => { if (!GQ) return; try { if (GQ.cur) { GQ.gl.endQuery(GQ.ext.TIME_ELAPSED_EXT); GQ.pend.push(GQ.cur); GQ.cur = null; } const q = GQ.pend[0]; if (q && GQ.gl.getQueryParameter(q, GQ.gl.QUERY_RESULT_AVAILABLE)) { GQ.pend.shift(); if (!GQ.gl.getParameter(GQ.ext.GPU_DISJOINT_EXT)) { const ms = GQ.gl.getQueryParameter(q, GQ.gl.QUERY_RESULT) / 1e6; window.__gpuMs = window.__gpuMs ? window.__gpuMs * 0.9 + ms * 0.1 : ms; } GQ.gl.deleteQuery(q); } } catch { /* no timer */ } };
  /* v801 WHITE SCREEN: the browser can take the graphics context away from the page (graphics-chip reset, graphics memory pressure, too many WebGL contexts). The picture then stays white while the HUD (plain page elements) keeps working, and the diagnostics line shows "draw 0". three.js restores itself when the browser gives the context back; this adds a visible note, a reset of our GL timer queries, a restore attempt after 3 s, and a RELOAD button if it never comes back. */
  { const cv = renderer.domElement; let lostAt = 0, tried = 0, bn = null;
    const LC = (() => { try { return renderer.getContext().getExtension('WEBGL_lose_context'); } catch { return null; } })();
    const note = (html, reload) => { if (!bn) { bn = document.createElement('div'); bn.id = 'glnote'; bn.style.cssText = 'position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:99999;background:rgba(10,14,22,.92);color:#fff;font:700 15px/1.4 system-ui,sans-serif;padding:14px 20px;border-radius:12px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.5);max-width:80vw'; document.body.appendChild(bn); } bn.innerHTML = html; if (reload) { const b = document.createElement('button'); b.textContent = 'RELOAD THE GAME'; b.style.cssText = 'display:block;margin:10px auto 0;padding:9px 18px;border:0;border-radius:8px;background:#ff7a1a;color:#fff;font:800 14px system-ui,sans-serif;cursor:pointer'; b.onclick = () => location.reload(); bn.appendChild(b); } };
    cv.addEventListener('webglcontextlost', (e) => { try { e.preventDefault(); } catch { /* noop */ } lostAt = performance.now(); tried = 0; window.__glLost = (window.__glLost | 0) + 1; note('GRAPHICS RESET BY THE BROWSER<br><span style="font-weight:500;font-size:13px">recovering the picture...</span>'); }, false);
    cv.addEventListener('webglcontextrestored', () => { lostAt = 0; try { if (GQ) { GQ.cur = null; GQ.pend.length = 0; } } catch { /* noop */ } try { renderer.resetState(); } catch { /* noop */ } if (bn) { bn.remove(); bn = null; } }, false);
    setInterval(() => { if (!lostAt) return; const t = (performance.now() - lostAt) / 1000; if (t > 3 && !tried) { tried = 1; try { if (LC) LC.restoreContext(); } catch { /* only works for a loss we caused */ } } if (t > 8 && bn && !bn.querySelector('button')) note('THE BROWSER TOOK THE GRAPHICS AWAY<br><span style="font-weight:500;font-size:13px">the picture did not come back by itself</span>', true); }, 1000); }
  const loop = (now) => {
    requestAnimationFrame(loop);
    { const capMs = Q.fps ? 1000 / Q.fps - 4 : (IS_ANDROID && (Q.low || Q.low2) ? 28 : 0); if (capMs && race && !race.paused && !loadScreen.visible && now - last < capMs) return; }   /* v610: the player's FRAME RATE LOCK (30 / 60) */   /* v471: weak Android: the game runs at a steady 30 fps (every 2nd screen refresh) instead of stuttering between 12 and 40 */
    { const D = window.__fd || (window.__fd = { n: 0, sum: 0, max: 0, long: 0 }), g9 = now - last; if (g9 < 8000) { D.n++; D.sum += g9; if (g9 > D.max) D.max = g9; if (g9 > 50) D.long++; } }   /* v528: frame-time stats for the on-screen diagnostics line */
    const dt = Math.min(0.1, (now - last) / 1000); last = now; bgLast = performance.now();
    if (!loadScreen.visible) adaptQuality(dt); else { Q.warm = Math.max(Q.warm, 4); Q.t = 0; Q.frames = 0; }   /* v598: the automatic graphics easing (draw distance, shadows, resolution) measured the LOADING screen's slow frames and then changed everything in the first seconds of the match = the glitch / shaking at the start; it now starts counting 4 s after the loading screen is gone */ flashPolice(now); A.sirenTickAll();
    if (race && window.__hallHold && hallS && hallS.readySent) { /* v764: the map is built and the plane is held behind the hangar: the hidden match is NOT updated or drawn at all (all the CPU goes to the hangar) */ }
    else if (race) { const c0 = performance.now(); if (race.over && race.menuOpen) closePause(); if (!race.paused) { const u0 = performance.now(); race.update(dt); window.__updMs = (window.__updMs || 0) * 0.9 + (performance.now() - u0) * 0.1; } else { try { const c9 = race.mission && race.mission.cs; if (c9) c9._tw = 0; } catch (e) { /* noop */ } if (race.bigMapOpen) race.drawBigMap(); }   /* v598: while the game is paused the match clock must not run: it follows the REAL clock, so after RESUME it jumped forward by the whole pause (the blue circle, the timer, the bombs all moved on) - the clock stamp is reset every paused frame */ if (!(IS_ANDROID && loadScreen.visible)) { const r0 = performance.now(); gpuBegin(); race.render(); gpuEnd(); window.__rndMs = (window.__rndMs || 0) * 0.9 + (performance.now() - r0) * 0.1; } window.__cpuMs = (window.__cpuMs || 0) * 0.9 + (performance.now() - c0) * 0.1;
      if (!loadScreen.visible && now - (Q.perfT || 0) > 600) { Q.perfT = now; let pe = document.getElementById('perfro'); if (!pe) { pe = document.createElement('div'); pe.id = 'perfro'; pe.style.cssText = 'position:fixed;left:6px;top:1px;z-index:3;pointer-events:none;white-space:pre;font:700 9px/10px system-ui,sans-serif;color:rgba(255,255,255,.7);text-shadow:0 1px 1px #000'; document.body.appendChild(pe); }
        try { const ri = renderer.info.render, mi = renderer.info.memory, D = window.__fd || { n: 1, sum: 16, max: 16, long: 0 }, fps = Math.round(D.n * 1000 / Math.max(1, D.sum)), fms = D.sum / Math.max(1, D.n), cpu = window.__cpuMs || 0, ping = race.multi && app.net ? Math.round(app.net.rtt || 0) : 0, hp = performance.memory ? ((now - (Q.hpT || 0) > 5000 && (Q.hpT = now, Q.hpV = Math.round(performance.memory.usedJSHeapSize / 1048576))), Q.hpV | 0) : 0,   /* v649: reading performance.memory is slow in Chrome (it measured about 9 ms): only every 5 s */ cs9 = race.mission && race.mission.cs, bots = cs9 && cs9.sim && cs9.sim.bots ? cs9.sim.bots.filter((q) => q.alive).length : 0;
          if (Q.sw === undefined) { try { const g9 = renderer.getContext(), e9 = g9.getExtension('WEBGL_debug_renderer_info'); Q.gpuN = e9 ? String(g9.getParameter(e9.UNMASKED_RENDERER_WEBGL)) : ''; } catch { Q.gpuN = ''; } Q.sw = /SwiftShader|llvmpipe|Basic Render|Software/i.test(Q.gpuN); }   /* v649: which graphics chip the browser really uses (software = no hardware acceleration) */
          let why = 'OK';   /* v528: a one-word guess at WHAT is slow */
          if (Q.sw) why = 'BROWSER USES SOFTWARE GRAPHICS: turn ON hardware acceleration (browser settings > System)'; else if (ping > 250) why = 'NET: ping ' + ping + ' ms (server / wifi, not the graphics)'; else if (fms > 24 && window.__gpuMs && window.__gpuMs > fms * 0.7) why = 'GPU: the graphics chip needs ' + window.__gpuMs.toFixed(0) + ' ms per frame (lower resolution / shadows / view distance)'; else if (fms > 24 && cpu > fms * 0.55) why = 'CPU: too much to draw/update (DC ' + ri.calls + ')'; else if (fms > 24) why = 'GPU: pixels / shadows (lower resolution or shadows)'; else if (D.max > 70 && fms < 24) why = 'STUTTER: single long frames (loading / garbage collection)'; else if (fms > 18) why = 'a bit slow';
          pe.textContent = 'FPS ' + fps + '  frame ' + fms.toFixed(0) + 'ms (worst ' + D.max.toFixed(0) + ', >50ms x' + D.long + ')  CPU ' + cpu.toFixed(0) + 'ms (game ' + (window.__updMs || 0).toFixed(0) + ' draw ' + (window.__rndMs || 0).toFixed(0) + ')' + (window.__gpuMs ? ' GPU ' + window.__gpuMs.toFixed(0) + 'ms' : '') + '  DC ' + ri.calls + '  TRI ' + Math.round(ri.triangles / 1000) + 'k  GEO ' + mi.geometries + '  TEX ' + mi.textures + '\nres x' + renderer.getPixelRatio().toFixed(2) + '  shadows ' + (renderer.shadowMap.enabled ? 'ON' : 'off') + '  view ' + Math.round(Q.far || 0) + 'm  ping ' + ping + 'ms  bots ' + bots + (hp ? '  heap ' + hp + 'MB' : '') + '   >> ' + why + (Q.gpuN ? '\nGPU ' + Q.gpuN.replace(/^ANGLE \(|\)$/g, '').slice(0, 70) : '');
          D.n = 0; D.sum = 0; D.max = 0; D.long = 0; } catch (e) { /* never break the frame */ } }
      if (IS_ANDROID && (Q.low || Q.low2) && !loadScreen.visible && now - (Q.potT || 0) > ((Q.potN || 0) > 12 ? 5000 : 1500)) { Q.potT = now; Q.potN = (Q.potN || 0) + 1;   /* v480: after the first 18 s the whole-scene pass runs every 5 s instead of every 1.5 s */ try { potatoize(race.scene); } catch (e) { /* never break the frame */ } } }   /* v468: Android: the 3D scene is NOT drawn behind the opaque loading screen (a budget phone spent the loading time rendering a picture nobody could see) */
    else if (app.screen !== 'title') { stage.update(dt); renderer.render(stage.scene, stage.camera); }   // v190: the home screen is a picture - the 3D stage is not drawn there (saves battery)
  };
  requestAnimationFrame(loop);
}
/* v819: phone keyboard on the name / room boxes: the keyboard's enter key says DONE and closes it, and a DONE button sits on the box itself while it is being typed in (the CONTINUE button was hidden behind the keyboard and nothing closed it) */
function doneKey(inp) {
  if (!inp || inp.dataset.dk) return; inp.dataset.dk = 1; inp.setAttribute('enterkeyhint', 'done');
  const w = document.createElement('div'); w.className = 'in-wrap'; inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'in-done'; b.textContent = 'DONE'; w.appendChild(b);
  const fin = () => { try { inp.blur(); } catch (e) { /* noop */ } setTimeout(() => { try { window.scrollTo(0, 0); } catch (e) { /* noop */ } }, 60); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); fin(); } });
  b.addEventListener('pointerdown', (e) => e.preventDefault());   // keeps the box focused until the finger lifts (no flicker, the button does not vanish before the tap lands)
  b.addEventListener('pointerup', (e) => { e.preventDefault(); A.sfx.click && A.sfx.click(); fin(); });
  b.addEventListener('click', (e) => { e.preventDefault(); fin(); });
}
doneKey($('inp-name')); doneKey($('mp-room'));
boot().catch((e) => { console.error(e); const p = document.querySelector('#loader p'); if (p) p.textContent = 'Error: ' + e.message; });
// v202: every BACK / LEAVE / DONE button of the project sits in the SAME place (top-left corner of its page) and looks the same
for (const el of document.querySelectorAll('#b-home-back, #b-profile-back, #b-levels-back, #b-cmb-back, #b-mp-back, #b-leave, #b-about-close, #b-help-close')) {
  const sec = el.closest('section'); if (sec) sec.appendChild(el); el.classList.add('navback'); el.textContent = el.id === 'b-leave' ? '\u2190 LEAVE' : '\u2190 BACK';
}
try { initCrashLog(() => { const cs = race && race.mission && race.mission.cs, inf = renderer && renderer.info && renderer.info.memory, q = new URLSearchParams(location.search).get('map'); return { map: String(q || (cs && cs.on ? 'jang' : race ? 'gta' : 'menu')).slice(0, 20) + (cs && cs.on ? ' (jang)' : race ? ' (gta)' : ''), geo: inf ? inf.geometries : 0, tex: inf ? inf.textures : 0, fps: Math.round(window.__lag && window.__lag.fps || 0) }; }, 'v782'); } catch (e) { /* noop */ }   /* v702: leaves a note if the phone kills the tab (see crashlog.js) */
globalThis.__phHold = () => !!(race && race.paused && !race.multi);   // map or menu open (single player): the mission directors stop too
window.__ph = { cmbL: cmbLayout, hs: cmbHitsSolid, rw: cmbRayWalls, renderer, potatoize, Q, P, goWeak, bld: () => cmbLayout().buildings, clinic: () => { const b = cmbLayout().buildings.find((q) => q.kind === "clinic"); return { x: CMB.x + b.x, z: CMB.z + b.z, fy: b.fy }; }, get voice() { return voice; }, onLobby: (m) => onLobby(m),  towers: () => cmbLayout().towers, openProfile: (m) => openProfile(m), renderLobby: () => renderLobby(), thumbsFor: (ids, fall, px) => makeThumbs(ids, fall, px), loadScreen, THREE, A, rend: renderer, app, Remote, stepBody, newBody, startSingle: (l) => startSingle(l), keys, press, touch, get race() { return race; }, get stage() { return stage; } };
window.__ph.startGta = () => startSingle(0);   /* v858: test hook */


// ------------------------------------------------------------------ touch controls
(function initTouch() {
  if (IS_TOUCH) document.body.classList.add('touch');
  const zone = $('touch'), joy = $('joy'), knob = $('joy-knob');
  if (!zone || !joy || !knob) return;
  const RAD = 56;
  let joyId = null, camId = null, ox = 0, oy = 0, lx = 0, ly = 0;
  const find = (list, id) => { for (const t of list) if (t.identifier === id) return t; return null; };
  const joyReset = () => { joyId = null; touch.x = touch.y = 0; joy.classList.remove('on'); joy.style.left = joy.style.top = ''; if (window.phApplyLayout) window.phApplyLayout(); knob.style.transform = 'translate(-50%, -50%)'; };   /* knob back to the middle every time it is let go */
  window.addEventListener('blur', () => { setSprintLock(false); joyReset(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { setSprintLock(false); joyReset(); } });
  setInterval(() => { if (document.body.classList.contains('driving')) { if (joyId !== null) joyReset(); if (sprintLock) setSprintLock(false); } }, 200);
  { const lk = document.createElement('i'); lk.id = 'joy-lock'; lk.innerHTML = '<svg viewBox="0 0 32 32" width="26" height="26" fill="#fff"><circle cx="19.5" cy="6.2" r="3.1"/><path d="M12.4 9.6l5.4-1.5c1.3-.4 2.7.2 3.3 1.4l1.7 3.2 3.5.9c1 .3 1.6 1.3 1.3 2.3-.3 1-1.3 1.6-2.3 1.3l-4.4-1.1c-.5-.1-.9-.4-1.2-.8l-.7-1.2-1.8 4.3 3.6 3.4c.4.4.7.9.7 1.5l.5 5.4c.1 1-.7 1.9-1.7 2-1 .1-1.9-.7-2-1.7l-.4-4.2-4.6-3.9c-.7-.6-.9-1.6-.5-2.4l1.9-4.3-2.2.6-1.7 3.5c-.4.9-1.5 1.3-2.4.9-.9-.4-1.3-1.5-.9-2.4l2.1-4.4c.3-.6.8-1 1.5-1.2z"/></svg>'; joy.appendChild(lk); }
  let lockArm = false;
  /* v419 (PUBG style): the move stick only starts where the stick control is (its home spot bottom-left, or wherever the player dragged it in the layout editor); every other touch, even in the upper-left above the peek buttons, turns the camera */
  /* v811 (Dr. Ikrma, new Android phone): the move stick is FIXED where it is drawn (its default spot, or where the player put it in the layout editor) and only a touch ON the ring starts it (ring radius + 12 px). Before, any touch within ~110 px of it (bigger than the ring) started the stick AND the stick jumped to the finger, so turning the camera with the thumb near the stick moved the player instead. Everything else on the screen, right up to the ring's edge, turns the camera. */
  const joyHome = () => {
    const r = joy.getBoundingClientRect();
    if (r.width > 20 && (!joy.classList.contains('on') || joyId === null)) return { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 + 12 };
    const W = window.innerWidth, H = window.innerHeight; let cx = Math.max(18, W * 0.03) + 75, cy = H - Math.max(14, H * 0.05) - 75;
    if (LAY.joy) { cx += (LAY.joy.x || 0) * W; cy += (LAY.joy.y || 0) * H; }
    return { x: cx, y: cy, R: 87 };
  };
  const inJoyZone = (x, y) => { const h = joyHome(); return Math.hypot(x - h.x, y - h.y) < h.R; };
  const stickTo = (tx, ty) => {   // knob + analog values for a finger at (tx, ty): the stick centre (ox, oy) never moves
    let dx = tx - ox, dy = ty - oy; const d = Math.hypot(dx, dy), rawDx = dx, rawDy = dy;   // v330: the sprint lock needs the finger dragged out PAST the ring, up onto the lock icon (PUBG), not just to the stick's edge
    if (d > RAD) { dx *= RAD / d; dy *= RAD / d; }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / RAD, ny = dy / RAD, mag = Math.hypot(nx, ny), k = mag < 0.14 ? 0 : (mag - 0.14) / 0.86 / mag; // dead zone, then analog 0..1
    touch.x = nx * k; touch.y = -ny * k;
    { const arm = rawDy <= -(RAD + 30) && Math.abs(rawDx) < 46 && !document.body.classList.contains('driving'); if (arm !== lockArm) { lockArm = arm; joy.classList.toggle('arm', arm); } }
  };
  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (joyId === null && !document.body.classList.contains('driving') && inJoyZone(t.clientX, t.clientY)) {   // the joystick lives in the LEFT third only (left fifth while scoped): the rest of the screen only turns the camera
        if (sprintLock) setSprintLock(false);
        const hm = joyHome(); joyId = t.identifier; ox = hm.x; oy = hm.y;   /* v811: the stick stays where it is drawn */
        joy.style.translate = ''; joy.style.left = ox + 'px'; joy.style.top = oy + 'px'; joy.classList.add('on'); stickTo(t.clientX, t.clientY);
      } else if (camId === null && (document.body.classList.contains('driving') || !inJoyZone(t.clientX, t.clientY) || joyId !== null)) { camId = t.identifier; lx = t.clientX; ly = t.clientY; }
    }
  }, { passive: false });
  zone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const j = joyId !== null ? find(e.touches, joyId) : null;
    if (j) stickTo(j.clientX, j.clientY);
    const c = camId !== null ? find(e.touches, camId) : null;
    if (c) { if (race && !race.over) { const ddx = c.clientX - lx, ddy = c.clientY - ly; race.look(ddx * 1.7 * (1 + Math.min(1.1, Math.abs(ddx) / 22)), ddy * 1.7); }   /* v337: fast swipes accelerate sideways so ONE swipe turns the camera right round (360) */ lx = c.clientX; ly = c.clientY; }
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId && lockArm) { lockArm = false; joy.classList.remove('arm'); joyId = null; joy.classList.remove('on'); joy.style.left = joy.style.top = ''; setSprintLock(true); continue; }
      if (t.identifier === joyId) { lockArm = false; joy.classList.remove('arm'); joyReset(); }
      if (t.identifier === camId) camId = null;
    }
    if (joyId !== null && !find(e.touches, joyId)) joyReset();   /* safety: the finger is gone, so the stick must be centred */
  };
  zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
  const btn = (id, down, up) => {
    const el = $(id); if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); down(); }, { passive: false });
    const u = (e) => { e.preventDefault(); e.stopPropagation(); if (up) up(); };
    el.addEventListener('touchend', u, { passive: false }); el.addEventListener('touchcancel', u, { passive: false });
  };
  // on-screen action buttons (laptop: mouse, phone: touch)
  const act = (id, fn, up) => { btn(id, fn, up); const el = $(id); if (el) { el.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); if (up) { el.addEventListener('mouseup', up); el.addEventListener('mouseleave', up); } } };
  act('a-jump', () => { if (race && !race.over && !race.menuOpen) { press.jump = true; touch.jump = true; } }, () => { touch.jump = false; });
  act('a-crouch', () => { if (race && !race.over && !race.menuOpen) race.toggleCrouch(); });
  for (const [id, v] of [['a-leanl', -1], ['a-leanr', 1]]) { const el = $(id); if (!el) continue; const on = (e) => { e.preventDefault(); e.stopPropagation(); if (race) race.leanTouch = v; race.leanWant = v; el.classList.add('on'); }, off = (e) => { if (e) e.preventDefault(); if (race && race.leanTouch === v) race.leanTouch = 0; if (race && race.leanWant === v) race.leanWant = 0; el.classList.remove('on'); };
    el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off); el.addEventListener('touchcancel', off); el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', off); }
  act('a-prone', () => { if (race && !race.over && !race.menuOpen) race.toggleProne(); });
  act('a-weapon', () => { if (race && !race.over && !race.menuOpen) race.toggleWheel(); });
  act('a-gl', () => { if (race && !race.over && !race.menuOpen && race.toggleGL) race.toggleGL(); });
  act('a-reload', () => { if (race && !race.over && !race.menuOpen) race.reload(); });
  act('a-fmode', () => { if (race && !race.over && !race.menuOpen) race.toggleFireMode(); });
  act('a-aim', () => { if (race && !race.over && !race.menuOpen) race.toggleAim(); });
  act('a-sight', () => { if (race && !race.over && !race.menuOpen) race.toggleRScope(); });   /* v789: PUBG 'tap to switch sight': red dot <-> plain iron sights on a phone (key N on a keyboard) */
  act('a-punch', () => { if (race && !race.over && !race.menuOpen) { race._dry = false; race.fireHeld = true; race.punch(); } }, () => { if (race) race.fireHeld = false; });
  btn('t-jump', () => { if (race && !race.over) { press.jump = true; touch.jump = true; } }, () => { touch.jump = false; });
  btn('t-dive', () => { if (race && !race.over) press.dive = true; });
  btn('t-bat', () => { if (race && !race.over && !race.menuOpen) race.swing(); });
  act('c-horn', () => { if (race) race.honkOn(); }, () => A.hornStop());
  act('c-lights', () => { if (race && !race.over) race.toggleLights(); });
  act('c-left', () => { touch.sl = 1; }, () => { touch.sl = 0; }); act('c-right', () => { touch.sr = 1; }, () => { touch.sr = 0; });
  act('c-gas', () => { touch.gas = 1; }, () => { touch.gas = 0; }); act('c-brake', () => { touch.brk = 1; }, () => { touch.brk = 0; });
  act('c-hb', () => { touch.hb = 1; }, () => { touch.hb = 0; });
  btn('b-grab', () => { touch.grab = true; press.grab = true; }, () => { touch.grab = false; });
  { const g = $('b-grab'); if (g) { g.addEventListener('mousedown', (e) => { e.preventDefault(); touch.grab = true; press.grab = true; }); window.addEventListener('mouseup', () => { touch.grab = false; }); } }
  btn('b-car', () => { if (race) race.toggleCar(); }); btn('b-exit', () => { if (race) race.toggleCar(); });
  for (const id of ['b-car', 'b-exit']) { const el = $(id); if (el) el.addEventListener('click', () => { if (race) race.toggleCar(); el.blur(); }); }
})();

// v471: Android: a service worker keeps the big versioned files (models, sounds, animations, the game script) on the phone after the first visit
try { if ((IS_ANDROID || IS_IOS) && 'serviceWorker' in navigator) window.addEventListener('load', () => { setTimeout(() => { navigator.serviceWorker.register('/sw.js').catch(() => {}); }, 4000); }); } catch (e) { /* no service worker: fine */ }

// v560: a page that is older than the live game (a long-open tab, a friend who has not reloaded) shows a small "NEW VERSION - TAP TO UPDATE" bar; on the title screen it simply reloads. It never reloads by itself in a lobby or a match.
(() => {
  const bd = document.querySelector('.verbadge'), mine = bd ? (/v\d+/.exec(bd.textContent) || [])[0] : ''; if (!mine) return; let bn = null;
  const show = (v) => { try { if (app.screen === 'title' && !race && !loadScreen.visible) { crashEv('reload-ver', mine + '>' + v); location.reload(); return; }   /* v715: never reload while a game is loading (PLAY was tapped, the loading screen is up but there is no 'race' yet: it used to restart the load from the beginning) */ if (bn) { bn.textContent = 'NEW VERSION ' + v + ' - TAP TO UPDATE'; return; } bn = document.createElement('div'); bn.id = 'ver-bar'; bn.textContent = 'NEW VERSION ' + v + ' - TAP TO UPDATE'; bn.style.cssText = 'position:fixed;left:50%;top:max(4px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9998;padding:4px 10px;border-radius:8px;background:rgba(14,116,144,.92);color:#fff;font:800 10px system-ui,sans-serif;letter-spacing:.4px;cursor:pointer;touch-action:manipulation;white-space:nowrap'; bn.onclick = () => location.reload(); document.body.appendChild(bn); } catch (e) { /* never break the game */ } };
  const ask = async () => { try { const r = await fetch('/api/ver', { cache: 'no-store' }), j = await r.json(); if (j && j.v && j.v !== mine) show(j.v); } catch (e) { /* offline */ } };
  setInterval(ask, 45000); document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
})();

/* v846 LAPTOP / DESKTOP ONLY: scale the Jang home menus (MAIN LOBBY, player page, multiplayer, levels, help, about) and the TEAM ROOM panels up to fit the screen. Phones / tablets (body.touch) and small laptops keep the normal size. zoom = the biggest scale that still fits the screen: min(screen size / 1366x700, panel width room, panel height room), at most 2x. */
(() => {
  const SC = { '#s-cmb': [0.56, 700], '#s-profile': [0.6, 840], '#s-mp': [0.9, 0], '#s-levels': [0.96, 0], '#s-help': [0.9, 0], '#s-about': [0.9, 0] };
  const fit = () => {
    try {
      const W = innerWidth, H = innerHeight, lap = !document.body.classList.contains('touch') && H >= 560 && W >= 900, sc = Math.min(W / 1366, H / 700);
      for (const id in SC) {
        const p = document.querySelector(id + ' .panel'); if (!p) continue;
        if (p.style.zoom) p.style.zoom = '';
        if (!lap || !p.offsetParent) continue;
        const w = p.offsetWidth, h = Math.max(p.scrollHeight, SC[id][1]), z = Math.min(2, sc, SC[id][0] * W / w, 0.94 * H / h);
        if (z > 1.04) p.style.zoom = z.toFixed(3);
      }
      const lb = document.querySelector('#s-lobby .lobby-bottom'), root = document.documentElement;
      if (lb) {
        root.style.removeProperty('--lz');
        if (lap && lb.offsetParent) { const h = Math.max(lb.scrollHeight, 330), z = Math.min(1.5, sc, 0.5 * H / h); if (z > 1.04) root.style.setProperty('--lz', z.toFixed(3)); }
      }
    } catch (e) { /* never break the menus */ }
  };
  let q = 0; const later = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; fit(); }); };
  addEventListener('resize', later);
  new MutationObserver(later).observe(document.getElementById('ui') || document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  setInterval(fit, 2000); later();
})();
