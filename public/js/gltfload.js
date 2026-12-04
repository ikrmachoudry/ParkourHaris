// v697: mkLoader(true) always installs the meshopt decoder (the village cow + hen are meshopt files on every device).
// v462: ANDROID-LITE models. Android phones get the compressed copies in models-lite/ (meshopt geometry + 512 px WebP textures, 23 MB -> 9 MB); desktop, iPhone and iPad keep the original HD files.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const IPHONE = typeof navigator !== 'undefined' && /iPhone|iPod/i.test(navigator.userAgent || '') && !/[?&]hd=1/.test(typeof location !== 'undefined' ? location.search : '');
/* v702: an iPhone tab is killed by Safari ("a problem repeatedly occurred", the page reloads = the game 'restarts by itself') when it uses too much memory. The HD character / car / gun files carry 1024 px textures (5.3 MB of video memory each, ten of them); on an iPhone screen 512 px looks the same, so every glTF texture wider than 512 is redrawn at 512 (a quarter of the memory) as soon as the file loads. */
const shrinkGltf = (g) => { try {
  const seen = new Set();
  g.scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k in m) { const t = m[k]; if (!t || !t.isTexture || seen.has(t)) continue; seen.add(t); const im = t.image, w = im && (im.width || 0), h = im && (im.height || 0); if (!im || !w || !h || Math.max(w, h) <= 512) continue; if (typeof document === 'undefined') continue;
      const k2 = 512 / Math.max(w, h), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k2)); cv.height = Math.max(1, Math.round(h * k2)); const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0, cv.width, cv.height); try { if (im.close) im.close(); } catch (e) { /* noop */ } t.image = cv; t.needsUpdate = true; } });
} catch (e) { /* the full-size texture stays */ } return g; };
export const mkLoader = (force) => { const l = new GLTFLoader(); if (force || typeof navigator !== 'undefined' && (/Android/i.test(navigator.userAgent || '') || (typeof location !== 'undefined' && /[?&]lite=1/.test(location.search)))) l.setMeshoptDecoder(MeshoptDecoder);
  if (IPHONE) { const ld = l.load.bind(l); l.load = (url, onLoad, onProg, onErr) => ld(url, (g) => { onLoad && onLoad(shrinkGltf(g)); }, onProg, onErr); }
  return l; };
