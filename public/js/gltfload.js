// v697: mkLoader(true) always installs the meshopt decoder (the village cow + hen are meshopt files on every device).
// v462: ANDROID-LITE models. Android phones get the compressed copies in models-lite/ (meshopt geometry + 512 px WebP textures, 23 MB -> 9 MB); desktop, iPhone and iPad keep the original HD files.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export const mkLoader = (force) => { const l = new GLTFLoader(); if (force || typeof navigator !== 'undefined' && (/Android/i.test(navigator.userAgent || '') || (typeof location !== 'undefined' && /[?&]lite=1/.test(location.search)))) l.setMeshoptDecoder(MeshoptDecoder); return l; };
