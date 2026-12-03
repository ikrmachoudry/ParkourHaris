// The only level: Punjabi GTA (an open city). buildLevel(0) builds it; the layout itself lives in gta.js / gtaworld.js.
import { World } from './world.js';
import { buildGta } from './gtaworld.js';
import { layout as cmbLayout, CMB, cmbInside, cmbG as cmbH, ROADS, onDeck, BRIDGE, isFlat } from './combat.js';
import { VILLAGE_ON, POND } from './village.js';
import { jangJeeps, garageCars, jangBikes } from './jangcars.js';

export const THEMES = {
  gta: {
    plat: ['#cfd8e3', '#e8c9a0', '#a8c5e8', '#f1e0a6', '#b9d9b0'], pad: '#ffffff', icePad: '#ffffff', edgeGlow: null,
    hazard: '#ff4d6d', hazard2: '#fff7d6', hub: '#5a6270', accent: '#ffd23f', convBase: '#4a3a5e', belt: '#ffe9a8',
  },
};

export function buildLevel(idx, headless = false, arrow = null, seed = 1) {
  const key = 'gta', th = THEMES[key];
  const world = new World(th, headless);
  world.arrowTexture = arrow;
  world.key = key; world.waterY = -40; world.killY = -60;
  const info = { key, spawn: { x: 0, y: 0, z: 1.5 }, signs: [], pads: [] };
  buildGta(world, th, info, seed);
  info.finishPlat = { far: -230 };
  world.finalize();
  info.length = -info.finishZ;
  info.checkpoints = world.checkpoints;
  info.endZ = info.finishPlat.far;
  return { world, info };
}

// v197: JANG is separate from the GTA city - it gets this empty World (no buildings, roads, traffic, scenery): flat ground and nothing else, so it loads fast and stays light
export function buildEmptyLevel(seed = 0) {
  const th = THEMES.gta, world = new World(th, false);
  world.key = 'gta'; world.waterY = -40; world.killY = -60;
  // the battle island's ground and every wall / roof / tree is what the player walks on (physics) - without it the player walks on a flat y=0 plane UNDER the hills and sinks through the map
  const T = (x, z) => (cmbInside(x, z) ? cmbH(x - CMB.x, z - CMB.z) : 0); world.terrain = T;
  { const L = cmbLayout(); for (const q of L.solids) { const ws = world.addStatic(CMB.x + q.x0, q.y0, CMB.z + q.z0, CMB.x + q.x1, q.y1, CMB.z + q.z1, { name: q.k === 'tree' || q.k === 'rock' || q.k === 'prop' ? 'prop' : 'building', slide: !!q.slide, sd: q.sd }); if (q.k === 'shutter' || q.k === 'glass') q._ws = ws; }   /* v677: the window glass too: shattering it must open the PLAYER's copy of the wall piece (it only opened the bots' copy, so you could never walk / crawl in) */ }
  if (VILLAGE_ON) { const P = POND, m = 1.45; world.pools.push({ x0: CMB.x + P.x - P.a * m, x1: CMB.x + P.x + P.a * m, z0: CMB.z + P.z - P.b * m, z1: CMB.z + P.z + P.b * m, surf: P.surf, own: true, off: isFlat }); }   /* v698: the village POND is swimmable (physics.js pools; the bowl itself is dug into the ground by rawH, so you only swim where the ground is under the water level; villagedraw.js draws the water) */
  world.finalize();
  const jj = jangJeeps(3, seed);
  return { world, info: { key: 'gta', spawn: { x: CMB.x, y: 0, z: CMB.z }, signs: [], pads: [], cars: [...jj, ...garageCars(), ...jangBikes(3, seed, jj)], track: { terrain: (x, z, y) => { const g = T(x, z); if (!cmbInside(x, z)) return g; if (y !== undefined && y < BRIDGE.y - 1.7) return g;   /* v579: a car (y given) DOWN IN THE RIVER BED under the bridge keeps the river-bed ground: it used to be lifted up into the deck (clipping through the bridge) */ const lx = x - CMB.x, lz = z - CMB.z; return lx > BRIDGE.xb - 0.5 && lx < BRIDGE.xa + 0.5 && Math.abs(lz - BRIDGE.z) < BRIDGE.w / 2 + 2.4 ? Math.max(g, BRIDGE.y) : g; }   /* v350: the deck height also counts 2.4 m beside the rails: the slope sampling under the car used to fall off the deck edge into the river bed (nose dipped into the deck) */, boxes: [], edge: 1900, waterY: -40, plazas: [], segs: ROADS.flatMap((r) => r.pts.slice(0, -1).map((p, i) => ({ ax: CMB.x + p[0], az: CMB.z + p[1], bx: CMB.x + r.pts[i + 1][0], bz: CMB.z + r.pts[i + 1][1], hw: r.w / 2 + 1 }))) }, finishZ: -99999, length: 99999, checkpoints: [], endZ: -230, finishPlat: { far: -230 } } };
}
