// MINI-MAP: a round GTA-style radar in the bottom-left corner. The city is drawn once into an offscreen canvas (roads, blocks, parks, the mountain road,
// the highway, houses and the repair shop); every frame a rotated window of it is blitted so your view direction is always "up".
import { PORT } from './port.js';
import { CMB, ROADS as CR, layout as cmbLayout, cmbH, FIELDS } from './combat.js';
import { GT, HILLS, BLK, RING_HW, ringPath, gtaBuildings, mtRoad, PARKS, REPAIR, HOMES, LOBBY, STUNT, PARK, parkPath, BANK, POLICE, ARMS, AUTOS, SNIPE } from './gta.js';

const W = 1100, O = 550;   // 1 px = 1 m, world -550..550
function drawStatic() {
  const cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d');
  g.fillStyle = '#2c78ad'; g.fillRect(0, 0, W, W);                                                // sea
  g.fillStyle = '#8dbf78'; g.beginPath(); g.roundRect ? g.roundRect(O - 495, O - 495, 990, 990, 90) : g.rect(O - 495, O - 495, 990, 990); g.fill();   // land
  g.fillStyle = '#e8dfb4'; g.lineWidth = 0;                                                       // beach rim
  { const M = GT.MT, gr = g.createRadialGradient(O + M.cx, O + M.cz, 8, O + M.cx, O + M.cz, M.R + 10); gr.addColorStop(0, '#f4f6fa'); gr.addColorStop(0.35, '#b7a98c'); gr.addColorStop(1, 'rgba(120,150,95,0)'); g.fillStyle = gr; g.beginPath(); g.arc(O + M.cx, O + M.cz, M.R + 10, 0, 7); g.fill(); }
  for (const [hx, hz, hr] of HILLS) { g.fillStyle = 'rgba(95,140,80,.55)'; g.beginPath(); g.arc(O + hx, O + hz, hr * 0.8, 0, 7); g.fill(); }
  // blocks, parks, buildings
  for (const bx of BLK) for (const bz of BLK) { const park = PARKS.some((p) => p[0] === bx && p[1] === bz); g.fillStyle = park ? '#6fc24f' : '#cfd3d9'; g.fillRect(O + bx - 23.5, O + bz - 23.5, 47, 47); }
  g.fillStyle = '#8f98a6'; for (const b of gtaBuildings()) g.fillRect(O + b.x - b.w / 2, O + b.z - b.d / 2, b.w, b.d);
  // roads
  const road = (pts, w) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#f4f4f4'; g.lineWidth = w + 3; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(O + p[0], O + p[1]) : g.moveTo(O + p[0], O + p[1]))); g.stroke(); g.strokeStyle = '#4a4f59'; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(O + p[0], O + p[1]) : g.moveTo(O + p[0], O + p[1]))); g.stroke(); };
  const w = GT.HW * 2;
  const C = GT.CITY;
  for (const q of GT.GRID) { road([[q, -C], [q, C]], w); road([[-C, q], [C, q]], w); }
  { const l = mtRoad(0); road([[-C, -C], [l.x, l.z]], w); }
  { const rp = ringPath(); rp.push(rp[0]); road(rp, RING_HW * 2); }
  { const pts = []; for (let i = 0; i <= 90; i++) { const p = mtRoad(i / 90); pts.push([p.x, p.z]); } road(pts, w); }
  { const pp = parkPath(); pp.push(pp[0]); road(pp, PARK.hw * 2); road([[240, 60], [318, 60], [PARK.cxW, PARK.zT - 1]], w); }   // the Stunt Park oval + its road
  { road(SNIPE.road, w); road(SNIPE.bypass, w); road(SNIPE.hill.map((q) => [q[0], q[1]]), w); g.fillStyle = '#4a4f59'; g.beginPath(); g.arc(O + SNIPE.pad.x, O + SNIPE.pad.z, SNIPE.pad.r, 0, 7); g.fill(); g.fillStyle = '#6b6f78'; g.fillRect(O + SNIPE.road[0][0] - 9, O + SNIPE.tun.z0, 18, SNIPE.tun.z1 - SNIPE.tun.z0); }   // the tunnel road, the bypass and the sniper's hill
  road([[GT.HWY.ax, 0], [GT.HWY.bx, 0]], w); g.fillStyle = '#4a4f59'; g.beginPath(); g.arc(O + GT.HWY.bx, O, 14, 0, 7); g.fill();
  { const Y = PORT.yard; road(PORT.road, w); g.fillStyle = '#7b8089'; g.fillRect(O + Y.x0, O + Y.z0, Y.x1 - Y.x0, Y.z1 - Y.z0);   // Haris Port: the paved yard, the piers and the lighthouse
    g.fillStyle = '#b98a56'; for (const pr of PORT.piers) g.fillRect(O + pr.x - pr.w / 2, O + PORT.pierZ0, pr.w, PORT.pierZ1 - PORT.pierZ0);
    g.fillStyle = '#e8e4da'; g.fillRect(O + PORT.light.x - 4, O + PORT.light.z - 4, 8, 8); g.fillStyle = '#c4231f'; g.fillRect(O + PORT.light.x - 2, O + PORT.light.z - 2, 4, 4); }
  // landmarks' footprints
  for (const h of HOMES) { g.fillStyle = h.color; g.fillRect(O + h.x - 6, O + h.z - 4.3 - 3 * Math.cos(h.yaw), 12, 8.6); }
  g.fillStyle = LOBBY.color; g.fillRect(O + LOBBY.x - LOBBY.w / 2, O + LOBBY.z - LOBBY.d / 2, LOBBY.w, LOBBY.d);   // the Mission Lobby
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(O + STUNT.startX, O - 1, 2, 2); g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.beginPath(); g.moveTo(O + STUNT.ramps[0][0], O); g.lineTo(O + STUNT.finishX, O); g.stroke();   // the stunt course
  g.fillStyle = '#d4a017'; g.fillRect(O + BANK.x - BANK.w / 2, O + BANK.z - BANK.d / 2, BANK.w, BANK.d); g.fillStyle = '#2a5bd7'; g.fillRect(O + POLICE.x - POLICE.w / 2, O + POLICE.z - POLICE.d / 2, POLICE.w, POLICE.d);   // the bank and the police station
  g.fillStyle = ARMS.color; g.fillRect(O + ARMS.x - ARMS.w / 2, O + ARMS.z - ARMS.d / 2, ARMS.w, ARMS.d); { const A = AUTOS.showroom; g.fillStyle = AUTOS.color; g.fillRect(O + A.x - A.w / 2, O + A.z - A.d / 2, A.w, A.d); g.fillStyle = 'rgba(34,211,238,.35)'; g.beginPath(); g.arc(O + AUTOS.zone.x, O + AUTOS.zone.z, AUTOS.zone.r, 0, 7); g.fill(); }
  const S = REPAIR.shop; g.fillStyle = '#ffb02e'; g.fillRect(O + S.x - S.w / 2, O + S.z - S.d / 2, S.w, S.d);
  return cv;
}

// the hidden COMBAT map (240 x 240 m, drawn once; sits at CMB.x / CMB.z in the world so teammates' dots land on it)
function drawCombat() {   // the BATTLE map as a 620 px picture (1 px = 1 m): shaded hills, the river, roads, fields, forests, buildings
  const H = CMB.half, S = 2 * H + 20, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), o = S / 2, L = cmbLayout();
  const im = g.createImageData(S, S), d = im.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i - o, z = j - o, h = cmbH(x, z), hs = (cmbH(x + 2, z + 2) - h) * 0.1, k = Math.min(1, Math.max(0, h / 45)), p = (j * S + i) * 4;
    let r, gg, b; if (h < -1.2) { r = 52; gg = 110; b = 178; } else if (h < -0.2) { r = 150; gg = 150; b = 112; } else { r = 76 + k * 100 + hs * 60; gg = 124 + k * 40 + hs * 60; b = 58 + k * 70 + hs * 60; }
    d[p] = r; d[p + 1] = gg; d[p + 2] = b; d[p + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  for (const f of FIELDS) { g.fillStyle = f[4] + 'cc'; g.fillRect(o + f[0], o + f[1], f[2] - f[0], f[3] - f[1]); }
  g.fillStyle = 'rgba(25,70,30,.55)'; for (const t of L.trees) { g.beginPath(); g.arc(o + t.x, o + t.z, 2.2, 0, 7); g.fill(); }
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const r of CR) { g.strokeStyle = r.dirt ? '#b79a6a' : '#e6e0c8'; g.lineWidth = r.w + 2; g.beginPath(); r.pts.forEach(([x, z], i) => (i ? g.lineTo(o + x, o + z) : g.moveTo(o + x, o + z))); g.stroke(); g.strokeStyle = r.dirt ? '#8a7048' : '#5a5e66'; g.lineWidth = r.w; g.beginPath(); r.pts.forEach(([x, z], i) => (i ? g.lineTo(o + x, o + z) : g.moveTo(o + x, o + z))); g.stroke(); }
  const B = L.bridge; g.fillStyle = '#d8d4c0'; g.fillRect(o + B.xb, o + B.z - B.w / 2, B.xa - B.xb, B.w);
  g.fillStyle = '#8b8b84'; for (const r of L.rocks) g.fillRect(o + r.x - r.s, o + r.z - r.s, 2 * r.s, 2 * r.s);
  for (const b of L.buildings) { g.fillStyle = '#2e2b26'; g.fillRect(o + b.x - b.w / 2 - 1, o + b.z - b.d / 2 - 1, b.w + 2, b.d + 2); g.fillStyle = b.kind === 'warehouse' || b.kind === 'hangar' ? '#a8b0b3' : b.roof === 'flat' ? '#8d8b84' : b.rc; g.fillRect(o + b.x - b.w / 2, o + b.z - b.d / 2, b.w, b.d); }
  g.strokeStyle = '#444'; g.lineWidth = 1.5; for (const f of L.fences) { g.beginPath(); g.moveTo(o + f.x0, o + f.z0); g.lineTo(o + f.x1, o + f.z1); g.stroke(); }
  g.strokeStyle = '#d33'; g.lineWidth = 4; g.strokeRect(o - H, o - H, 2 * H, 2 * H);
  return cv;
}

// a mission route is either one red line (a list of points) or { lines: [{ pts, color }] }
const routeLines = (r) => (!r ? [] : Array.isArray(r) ? (r.length > 1 ? [{ pts: r, color: 'rgba(230,30,30,.95)' }] : []) : (r.lines || []).filter((l) => l.pts && l.pts.length > 1));

/* v866: the DEAD INTELLIDROID: a red map PIN (tip on the body, white cross = revive) that blinks, drawn on the minimap rim and the big map */
const deadPin = (g, px, py, a, lw) => { g.save(); const cy = py - a * 1.55, r = a * 0.82, blink = 0.72 + 0.28 * Math.sin(Date.now() / 260); g.globalAlpha = blink; g.lineJoin = 'round';
  const body = () => { g.beginPath(); g.moveTo(px, py); g.lineTo(px - r * 0.86, cy + r * 0.5); g.lineTo(px + r * 0.86, cy + r * 0.5); g.closePath(); g.moveTo(px + r, cy); g.arc(px, cy, r, 0, Math.PI * 2); };
  body(); g.lineWidth = lw * 2.1; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#e02020'; g.fill(); g.lineWidth = lw * 0.6; g.strokeStyle = '#4a0000'; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, r * 0.3); g.lineCap = 'round'; g.beginPath(); g.moveTo(px - r * 0.45, cy); g.lineTo(px + r * 0.45, cy); g.moveTo(px, cy - r * 0.45); g.lineTo(px, cy + r * 0.45); g.stroke(); g.restore(); };
const droidArrow = (g, px, py, a, lw) => { g.save(); g.beginPath(); g.moveTo(px, py - a); g.lineTo(px + a * 0.88, py + a * 0.85); g.lineTo(px, py + a * 0.35); g.lineTo(px - a * 0.88, py + a * 0.85); g.closePath(); g.lineJoin = 'round'; g.lineWidth = lw * 2.1; g.strokeStyle = '#ffffff'; g.stroke(); g.lineWidth = lw; g.strokeStyle = '#04200d'; g.stroke(); g.fillStyle = '#1fe05a'; g.fill(); g.restore(); };   // v664: INTELLIDROID = a GREEN ARROW (white + dark edge) on the minimap and the big map
/* v867 SQUARE MINIMAP (PUBG style): a rounded square instead of a circle. Helpers: the clip / rim path, and "pin to the edge" for far markers. */
const sqPath = (g, S, m = 1) => { const r = S * 0.07, x = m, y = m, w = S - 2 * m; g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + w - r); g.arcTo(x + w, y + w, x + w - r, y + w, r); g.lineTo(x + r, y + w); g.arcTo(x, y + w, x, y + w - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath(); };
const sqClamp = (S, px, py, lim) => { const dx = px - S / 2, dy = py - S / 2, m = Math.max(Math.abs(dx), Math.abs(dy)); return m > lim ? [S / 2 + dx / m * lim, S / 2 + dy / m * lim] : [px, py]; };
const sqOut = (S, px, py, lim) => Math.max(Math.abs(px - S / 2), Math.abs(py - S / 2)) > lim;
/* v867 a small footprint (sole + heel), pointing "up" at angle 0; col = fill; a = alpha */
const footPrint = (g, px, py, ang, sz, side, col, a) => { g.save(); g.translate(px, py); g.rotate(ang); g.globalAlpha = a; g.fillStyle = col; g.strokeStyle = 'rgba(40,0,0,.85)'; g.lineWidth = Math.max(1, sz * 0.14); const sx = (side ? 1 : -1) * sz * 0.42; g.beginPath(); g.ellipse(sx, -sz * 0.32, sz * 0.5, sz * 0.78, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(sx * 0.9, sz * 0.82, sz * 0.36, sz * 0.4, 0, 0, 7); g.fill(); g.stroke(); g.restore(); };
const stepCol = (d) => { const f = Math.min(1, Math.max(0, (d - 8) / 12)); return 'rgb(' + Math.round(214 + 41 * f) + ',' + Math.round(20 + 120 * f) + ',' + Math.round(28 + 120 * f) + ')'; };   // dark red under ~8 m, pink at 20 m
export class Minimap {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.map = null; this.R = 95; this.t = 0;
    this.resize();
  }
  resize() { const d = Math.min(2, window.devicePixelRatio || 1), s = this.cv.clientWidth || 150; this.cv.width = this.cv.height = Math.round(s * d); }
  // view: { x, z, head } where head = the world direction (yaw) that should point up;  me: { x, z, yaw };  others: [{ x, z, color }]
  tick(dt, iv) { this.t += dt || 0; if (this.t < (iv || 0.033)) return false; this.t = 0; return true; }
  draw(view, me, others, dt, marks, route, wi) {
    if (dt !== -1) { this.t += dt || 0; if (this.t < 0.033) return; this.t = 0; }   // v481: dt = -1: the caller already decided (tick) that it is time
    if (!this.map && !this.jangView) this.map = drawStatic();   // v482: Jang never even builds the GTA city picture
    const g = this.g, S = this.cv.width; if (!S) { this.resize(); return; }
    const k = S / 2 / this.R, th = view.head - Math.PI, c = Math.cos(th), s = Math.sin(th);
    g.save(); g.clearRect(0, 0, S, S); g.beginPath(); sqPath(g, S, 1); g.clip();
    g.fillStyle = '#2c78ad'; g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2); g.scale(k, k); g.rotate(th); g.translate(-view.x, -view.z); if (!this.jangView) g.drawImage(this.map, -O, -O);   /* v481: in Jang the (hidden) city is not painted under the island 30 times a second */ if (this.jangView) g.drawImage(this.cmap || (this.cmap = drawCombat()), CMB.x - CMB.half - 10, CMB.z - CMB.half - 10);   /* v482: the Jang island is only painted in Jang (GTA and Jang are two different games: neither map shows the other) */ g.restore();
    const toScr = (x, z) => { const dx = x - view.x, dz = z - view.z; return [S / 2 + (dx * c - dz * s) * k, S / 2 + (dx * s + dz * c) * k]; };
    if (this.zone) { const Z = this.zone, [zx, zy] = toScr(CMB.x + Z.x, CMB.z + Z.z), [nx, ny] = toScr(CMB.x + Z.nx, CMB.z + Z.nz); g.save(); g.fillStyle = 'rgba(220,40,40,.28)'; g.beginPath(); g.rect(-S, -S, 3 * S, 3 * S); g.arc(zx, zy, Z.r * k, 0, 7, true); g.fill('evenodd'); g.strokeStyle = '#3b82f6'; g.lineWidth = Math.max(2, S / 60); g.beginPath(); g.arc(zx, zy, Z.r * k, 0, 7); g.stroke(); if (!Z.last) { g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, S / 90); g.beginPath(); g.arc(nx, ny, Z.nr * k, 0, 7); g.stroke(); } g.restore(); }   // v243: blue = the safe zone now, white = the next one, red = danger
    if (this.bomb) { const B = this.bomb, [bx, by] = toScr(CMB.x + B.x, CMB.z + B.z); g.save(); g.fillStyle = B.warn ? 'rgba(255,60,40,.18)' : 'rgba(255,40,30,.38)'; g.strokeStyle = '#ff3b30'; g.lineWidth = Math.max(2, S / 70); g.beginPath(); g.arc(bx, by, B.r * k, 0, 7); g.fill(); g.stroke(); g.restore(); }   // v251: the red BOMBING circle
    if (this.air) { const [ax, ay] = toScr(CMB.x + this.air.x, CMB.z + this.air.z); g.save(); g.fillStyle = '#ffc21a'; g.strokeStyle = '#7a1a10'; g.lineWidth = 2; g.fillRect(ax - 5, ay - 5, 10, 10); g.strokeRect(ax - 5, ay - 5, 10, 10); g.restore(); }   // v251: the airdrop crate
    const icon = (x, z, bg, glyph, r) => {   // landmark badge, pinned to the rim when it is far away
      let [px, py] = toScr(x, z); [px, py] = sqClamp(S, px, py, S / 2 - r - 3);
      g.fillStyle = bg; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, S / 90); g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.stroke();
      g.font = Math.round(r * 1.25) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(glyph, px, py + 1);
    };
    { const RL = routeLines(route); if (RL.length) { g.save(); g.beginPath(); sqPath(g, S, 1); g.clip(); g.lineWidth = Math.max(2.5, S / 45); g.lineJoin = 'round'; g.lineCap = 'round'; for (const L of RL) { g.strokeStyle = L.color; g.beginPath(); L.pts.forEach((q, i) => { const [qx, qy] = toScr(q[0], q[1]); if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }); g.stroke(); }
      for (const m of marks || []) if (m.ring) { const [cx, cy] = toScr(m.x, m.z), [ex] = toScr(m.x + m.ring, m.z); g.strokeStyle = m.color; g.lineWidth = Math.max(2, S / 60); g.beginPath(); g.arc(cx, cy, Math.max(4, Math.abs(ex - cx)), 0, 7); g.stroke(); }
      g.restore(); } }   // where the thief is heading / the lines of the mission
    if (this.nav && this.nav.pts) { g.save(); g.beginPath(); sqPath(g, S, 1); g.clip(); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [col, wd] of [['#ffffff', Math.max(4, S / 28)], ['#2f8cff', Math.max(2.6, S / 46)]]) { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); this.nav.pts.forEach((q, i) => { const [qx, qy] = toScr(q[0], q[1]); if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }); g.stroke(); } g.restore(); }   // the blue way to the pin you tapped on the big map
    const r = Math.max(8, S / 14);
    for (const q of this.pins || []) icon(q.x, q.z, q.col || '#e11d48', '\u{1F6A9}', r * 0.85);   // v410: team pins (flags)
    if (this.nav) icon(this.nav.x, this.nav.z, '#2f8cff', '\u{1F4CD}', r * 0.9);
    icon(REPAIR.x, REPAIR.z, '#e8890c', '\u{1F527}', r); icon(LOBBY.x, LOBBY.z, LOBBY.color, '\u{1F3AF}', r); icon(380, 92, '#22c55e', '\u{1F3CE}', r); icon(BANK.x, BANK.z, '#d4a017', '\u{1F3E6}', r * 0.85); icon(POLICE.x, POLICE.z, '#2a5bd7', '\u{1F693}', r * 0.85); icon(-170, 470, '#0e7490', '\u2693', r);
    for (const m of marks || []) icon(m.x, m.z, m.color, m.glyph, r * 0.95);   // mission targets (the thief, the police station)
    let near = null, nd = 1e9;
    for (const h of HOMES) { icon(h.x, h.z, h.color, '\u{1F3E0}', r * 0.85); const d = Math.hypot(h.x - view.x, h.z - view.z); if (d < nd) { nd = d; near = h; } }
    const label = (txt, x, z, color) => {   // the name of the home you are closest to, always upright under its badge
      const [px, py] = toScr(x, z), fs = Math.round(Math.max(9, S / 12)); g.font = '900 ' + fs + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
      const ty = Math.min(S - fs - 2, py + r * 0.95); g.lineWidth = Math.max(3, S / 40); g.strokeStyle = '#0b1220'; g.lineJoin = 'round'; g.strokeText(txt, px, ty); g.fillStyle = color; g.fillText(txt, px, ty);
    };
    if (near && nd < 70) label(near.name.toUpperCase(), near.x, near.z, '#ffffff');
    if (Math.hypot(REPAIR.x - view.x, REPAIR.z - view.z) < 60) label('REPAIR', REPAIR.x, REPAIR.z, '#ffd23f');
    if (Math.hypot(LOBBY.x - view.x, LOBBY.z - view.z) < 70) label('MISSIONS', LOBBY.x, LOBBY.z, '#d9b8ff');
    if (Math.hypot(380 - view.x, 92 - view.z) < 90) label('STUNT PARK', 380, 92, '#8dffb0');
    if (Math.hypot(-170 - view.x, 470 - view.z) < 110) label('HARIS PORT', -170, 470, '#7ff0ff');
    if (this.jangView && this.steps && this.steps.length) { const nw = performance.now(); for (const m of this.steps) { const age = (nw - m.t) / 2500, d = Math.hypot(m.x - view.x, m.z - view.z); if (age >= 1 || d > 21) continue; const [px, py] = toScr(m.x, m.z); if (sqOut(S, px, py, S / 2 - 4)) continue; const [fx, fy] = toScr(m.x + Math.sin(m.yaw), m.z + Math.cos(m.yaw)); footPrint(g, px, py, Math.atan2(fy - py, fx - px) + Math.PI / 2, Math.max(5.6, S / 12.5), m.side, stepCol(d), Math.min(1, (1 - age) * 1.25) * (0.98 - 0.35 * d / 21)); } }   // v867: red footprints of nearby enemies
    for (const o of others || []) { const [px, py] = toScr(o.x, o.z); if (sqOut(S, px, py, S / 2 - 4)) continue; g.fillStyle = o.color || '#ff5f5f'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, S / 100); const rr = o.n ? S / 30 : S / 40; g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill(); g.stroke(); if (o.n) { g.font = '900 ' + Math.round(rr * 1.35) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(2, rr * 0.35); g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(o.n, px, py + 1); g.fillStyle = '#fff'; g.fillText(o.n, px, py + 1); } }
    if (wi) {   // police: the search circle (pulses blue / red) and the officers (flashing blue / red dots)
      const f = wi.phase;
      if (wi.circle) { const [cx, cy] = toScr(wi.circle.x, wi.circle.z), rr = wi.circle.r * k; g.save(); g.beginPath(); sqPath(g, S, 1); g.clip();
        g.fillStyle = f ? 'rgba(40,90,255,.22)' : 'rgba(255,40,40,.16)'; g.strokeStyle = f ? 'rgba(90,140,255,.95)' : 'rgba(255,90,90,.95)'; g.lineWidth = Math.max(2.5, S / 40); g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill(); g.stroke(); g.restore(); }
      for (const c of wi.cops) { const [px, py] = toScr(c.x, c.z); if (sqOut(S, px, py, S / 2 - 3)) continue; g.fillStyle = f ? '#3b6bff' : '#ff3b3b'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.2, S / 110); g.beginPath(); g.arc(px, py, c.car ? S / 38 : S / 52, 0, 7); g.fill(); g.stroke(); }
    }
    // me: an arrow in the middle that points where I am heading
    g.save(); g.translate(S / 2, S / 2); g.rotate(-(me.yaw - view.head)); const a = S / 22;
    g.fillStyle = '#ffffff'; g.strokeStyle = '#13203a'; g.lineWidth = Math.max(1.5, S / 100); g.beginPath(); g.moveTo(0, -a * 1.4); g.lineTo(a, a); g.lineTo(0, a * 0.5); g.lineTo(-a, a); g.closePath(); g.fill(); g.stroke(); g.restore();
    if (this.droidDead && this.jangView) { let [px, py] = toScr(CMB.x + this.droidDead.x, CMB.z + this.droidDead.z); [px, py] = sqClamp(S, px, py, S / 2 - 9); { const a3 = Math.max(8, S / 26); deadPin(g, px, Math.min(S - 2, Math.max(py, a3 * 2.7)), a3, Math.max(2.5, S / 55)); } }   // v866: dead INTELLIDROID = red revive pin
    if (this.droidPin && this.jangView) { let [px, py] = toScr(CMB.x + this.droidPin.x, CMB.z + this.droidPin.z); [px, py] = sqClamp(S, px, py, S / 2 - 9); const a = Math.max(10, S / 20); droidArrow(g, px, py, a, Math.max(2.5, S / 55)); }   // v568: INTELLIDROID = dark black triangle with a red edge (on the rim when it is far)
    // rim + north marker
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(2, S / 60); g.beginPath(); sqPath(g, S, g.lineWidth / 2); g.stroke();
    const na = Math.atan2(-s * -1, c * 0) ; void na;
    for (const [lt, wx, wz, col] of [['N', 0, -1, '#e5322d'], ['E', 1, 0, '#ffffff'], ['S', 0, 1, '#ffffff'], ['W', -1, 0, '#ffffff']]) {   // v264: a real compass on the rim: N red, E S W white, they turn with the map
      const [qx, qy] = toScr(view.x + wx * 1000, view.z + wz * 1000), dx = qx - S / 2, dy = qy - S / 2, d = Math.max(Math.abs(dx), Math.abs(dy)) || 1, nr = S / 2 - S / 12, px = S / 2 + dx / d * nr, py = S / 2 + dy / d * nr, rr = S / 15;
      g.fillStyle = 'rgba(10,14,22,.78)'; g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill(); g.fillStyle = col; g.font = '900 ' + Math.round(S / 10) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lt, px, py + S / 250); }
  }
  bigOpen() { if (this.bz) this.bz.set = false; }
  // zoom about the screen point (px, py) of the big map canvas by the factor f; pan by a screen-pixel drag
  bigZoom(f, px, py) { const bz = this.bz, S = this.bS; if (!bz || !S) return; const k0 = S / this.bW() * bz.z, wx = bz.cx + (px - S / 2) / k0, wz = bz.cz + (py - S / 2) / k0; bz.z = Math.min(9, Math.max(1, bz.z * f)); const k1 = S / this.bW() * bz.z; bz.cx = wx - (px - S / 2) / k1; bz.cz = wz - (py - S / 2) / k1; }
  bigPan(dx, dy) { const bz = this.bz, S = this.bS; if (!bz || !S) return; const k = S / this.bW() * bz.z; bz.cx -= dx / k; bz.cz -= dy / k; }
  // the whole island, north up: tap/click the small map (or press M / Tab) to open, again (or Esc) to close
  bW() { return this.jangView ? 2 * CMB.half + 20 : 1020; }
  // v236: the battle island map (Jang): you, your teammates, whole island or zoomed; no city, shops or routes
  drawBigJang(cv, me, others) {
    const S = Math.round(Math.min(window.innerHeight * 0.8, window.innerWidth * 0.44)); if (cv.width !== S) { cv.width = cv.height = S; try { cv.parentNode.style.setProperty('--jmS', S + 'px'); } catch (e) { /* no parent */ } }   // v481: a centred square (not the whole screen): the controls around it stay usable
    const W = this.bW(), bz = this.bz || (this.bz = { z: 1, cx: 0, cz: 0, set: false }); if (!bz.set) { bz.set = true; bz.z = 1.6; bz.cx = me.x; bz.cz = me.z; }
    bz.z = Math.min(6, Math.max(1, bz.z)); const lim = (W / 2) * (1 - 1 / bz.z); bz.cx = Math.max(CMB.x - lim, Math.min(CMB.x + lim, bz.cx)); bz.cz = Math.max(CMB.z - lim, Math.min(CMB.z + lim, bz.cz)); this.bS = S;
    const g = cv.getContext('2d'), k = S / W * bz.z, P = (x, z) => [S / 2 + (x - bz.cx) * k, S / 2 + (z - bz.cz) * k];
    g.clearRect(0, 0, S, S); g.fillStyle = '#2c78ad'; g.fillRect(0, 0, S, S);
    const cm = this.cmap || (this.cmap = drawCombat()), [x0, y0] = P(CMB.x - CMB.half - 10, CMB.z - CMB.half - 10); g.drawImage(cm, x0, y0, W * k, W * k);
    if (this.zone) { const Z = this.zone, [zx, zy] = P(CMB.x + Z.x, CMB.z + Z.z), [nx, ny] = P(CMB.x + Z.nx, CMB.z + Z.nz); g.save(); g.fillStyle = 'rgba(220,40,40,.28)'; g.beginPath(); g.rect(0, 0, S, S); g.arc(zx, zy, Z.r * k, 0, 7, true); g.fill('evenodd'); g.strokeStyle = '#3b82f6'; g.lineWidth = 4; g.beginPath(); g.arc(zx, zy, Z.r * k, 0, 7); g.stroke(); if (!Z.last) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(nx, ny, Z.nr * k, 0, 7); g.stroke(); } g.restore(); }
    if (this.bomb) { const B = this.bomb, [bx, by] = P(CMB.x + B.x, CMB.z + B.z); g.save(); g.fillStyle = B.warn ? 'rgba(255,60,40,.18)' : 'rgba(255,40,30,.38)'; g.strokeStyle = '#ff3b30'; g.lineWidth = 4; g.beginPath(); g.arc(bx, by, B.r * k, 0, 7); g.fill(); g.stroke(); g.restore(); }
    if (this.air) { const [ax, ay] = P(CMB.x + this.air.x, CMB.z + this.air.z); g.save(); g.fillStyle = '#ffc21a'; g.strokeStyle = '#7a1a10'; g.lineWidth = 2; g.fillRect(ax - 7, ay - 7, 14, 14); g.strokeRect(ax - 7, ay - 7, 14, 14); g.restore(); }
    const r = Math.max(8, S / 46);
    for (const q of this.pins || []) {   // v410: team pins: a flag badge and 'PIN - NAME' under it
      const [px, py] = P(q.x, q.z); g.fillStyle = q.col || '#e11d48'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, r * 1.05, 0, 7); g.fill(); g.stroke();
      g.font = Math.round(r * 1.3) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('\u{1F6A9}', px, py + 1);
      const fs = Math.round(Math.max(11, S / 38)), tx = q.me ? 'YOUR PIN' : 'PIN - ' + q.nm; g.font = '900 ' + fs + 'px Arial, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#0b1220'; g.strokeText(tx, px, py + r * 1.05 + fs * 0.8); g.fillStyle = '#fff'; g.fillText(tx, px, py + r * 1.05 + fs * 0.8); }
    for (const q of this.downs || []) { const [px, py] = P(q.x, q.z), pu = 1 + Math.sin(performance.now() / 180) * 0.18;   /* v551: a downed teammate: pulsing red cross pin, his name and the seconds left */
      g.fillStyle = '#d61f1f'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, r * 1.15 * pu, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; const cw = r * 0.2, cl = r * 0.62; g.fillRect(px - cw, py - cl, cw * 2, cl * 2); g.fillRect(px - cl, py - cw, cl * 2, cw * 2);
      const fs = Math.round(Math.max(11, S / 38)), tx = q.nm + ' DOWN ' + Math.ceil(q.left) + 's'; g.font = '900 ' + fs + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#0b1220'; g.strokeText(tx, px, py + r * 1.2 + fs * 0.8); g.fillStyle = '#ff7a7a'; g.fillText(tx, px, py + r * 1.2 + fs * 0.8); }
    if (this.droidDead) { const [px, py] = P(CMB.x + this.droidDead.x, CMB.z + this.droidDead.z), a2 = r * 1.5; deadPin(g, px, py, a2, 4); g.save(); const fs = Math.round(Math.max(11, S / 38)), tx = 'INTELLIDROID DEAD - REVIVE'; g.font = '900 ' + fs + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(tx, px, py - a2 * 2.7 - fs * 0.7); g.fillStyle = '#c40000'; g.fillText(tx, px, py - a2 * 2.7 - fs * 0.7); g.restore(); }   // v866
    if (this.droidPin) { const [px, py] = P(CMB.x + this.droidPin.x, CMB.z + this.droidPin.z), a = r * 1.25; droidArrow(g, px, py, a, 4); g.save(); const fs = Math.round(Math.max(11, S / 38)); g.font = '900 ' + fs + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText('INTELLIDROID', px, py - a - fs * 0.7); g.fillStyle = '#0a8f36'; g.fillText('INTELLIDROID', px, py - a - fs * 0.7); g.restore(); }   // v568; v664: green
    if (this.steps && this.steps.length) { const nw = performance.now(); for (const m of this.steps) { const age = (nw - m.t) / 2500, d = Math.hypot(m.x - me.x, m.z - me.z); if (age >= 1 || d > 21) continue; const [px, py] = P(m.x, m.z), [fx, fy] = P(m.x + Math.sin(m.yaw), m.z + Math.cos(m.yaw)); footPrint(g, px, py, Math.atan2(fy - py, fx - px) + Math.PI / 2, Math.max(8, r * 1.3), m.side, stepCol(d), Math.min(1, (1 - age) * 1.25) * (0.98 - 0.35 * d / 21)); } }   // v867: red footprints on the big map
    for (const o of others || []) { const [px, py] = P(o.x, o.z); g.fillStyle = o.color || '#4ade80'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; const rr = o.n ? r * 0.95 : r * 0.7; g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill(); g.stroke(); if (o.n) { g.font = '900 ' + Math.round(rr * 1.35) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(2.5, rr * 0.3); g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(o.n, px, py + 1); g.fillStyle = '#fff'; g.fillText(o.n, px, py + 1); } }
    { const [px, py] = P(me.x, me.z), a = r * 0.9; g.save(); g.translate(px, py); g.rotate(Math.PI - me.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#13203a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -a * 1.5); g.lineTo(a, a); g.lineTo(0, a * 0.5); g.lineTo(-a, a); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.fillStyle = '#fff'; g.font = '900 ' + Math.round(S / 28) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'top'; g.strokeStyle = '#0b1220'; g.lineWidth = 4; g.strokeText('N', S / 2, 6); g.fillText('N', S / 2, 6);
  }
  drawBig(cv, me, others, marks, route, wi) {
    if (this.jangView) { this.drawBigJang(cv, me, others); return; }
    if (!this.map) this.map = drawStatic();
    const S = Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.95); if (cv.width !== S) cv.width = cv.height = S;
    // zoom + pan (pinch, mouse wheel / trackpad pinch, + - buttons, drag): opens zoomed in on the player, whole island = zoom 1
    const bz = this.bz || (this.bz = { z: 2.2, cx: 0, cz: 0, set: false }); if (!bz.set) { bz.set = true; bz.z = 2.2; bz.cx = me.x; bz.cz = me.z; }
    bz.z = Math.min(9, Math.max(1, bz.z)); const lim = 510 * (1 - 1 / bz.z) + 40; bz.cx = Math.max(-lim, Math.min(lim, bz.cx)); bz.cz = Math.max(-lim, Math.min(lim, bz.cz)); this.bS = S;
    const g = cv.getContext('2d'), k = S / 1020 * bz.z, ox = S / 2 - bz.cx * k, oy = S / 2 - bz.cz * k;
    g.clearRect(0, 0, S, S); g.fillStyle = '#2c78ad'; g.fillRect(0, 0, S, S);
    g.save(); g.translate(ox, oy); g.scale(k, k); g.drawImage(this.map, -O, -O); g.restore();
    const P = (x, z) => [ox + x * k, oy + z * k];
    const badge = (x, z, bg, glyph, r, name, col, side = 0) => { const [px, py] = P(x, z); g.fillStyle = bg; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.stroke();
      g.font = Math.round(r * 1.2) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(glyph, px, py + 1);
      if (name) { const fs = Math.round(Math.max(11, S / 38)); g.font = '900 ' + fs + 'px Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = side < 0 ? 'right' : side > 0 ? 'left' : 'center'; const tx = px + side * (r + 4), ty = side ? py : py + r + fs * 0.7; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#0b1220'; g.strokeText(name, tx, ty); g.fillStyle = col || '#fff'; g.fillText(name, tx, ty); } };
    { g.lineWidth = Math.max(3, S / 150); g.lineJoin = 'round'; g.lineCap = 'round'; for (const L of routeLines(route)) { g.strokeStyle = L.color; g.beginPath(); L.pts.forEach((q, i) => { const [qx, qy] = P(q[0], q[1]); if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }); g.stroke(); }
      for (const m of marks || []) if (m.ring) { const [cx, cy] = P(m.x, m.z); g.strokeStyle = m.color; g.lineWidth = Math.max(2.5, S / 120); g.beginPath(); g.arc(cx, cy, Math.max(5, m.ring * k), 0, 7); g.stroke(); } }
    if (this.nav && this.nav.pts) { g.lineJoin = 'round'; g.lineCap = 'round'; for (const [col, wd] of [['#ffffff', Math.max(6, S / 85)], ['#2f8cff', Math.max(3.6, S / 140)]]) { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); this.nav.pts.forEach((q, i) => { const [qx, qy] = P(q[0], q[1]); if (i) g.lineTo(qx, qy); else g.moveTo(qx, qy); }); g.stroke(); } }
    const r = Math.max(9, S / 40);
    badge(REPAIR.x, REPAIR.z, '#e8890c', '\u{1F527}', r, 'REPAIR SHOP', '#ffd23f'); badge(LOBBY.x, LOBBY.z, LOBBY.color, '\u{1F3AF}', r, 'MISSION LOBBY', '#d9b8ff'); badge(380, 92, '#22c55e', '\u{1F3CE}', r, 'STUNT PARK', '#8dffb0'); badge(347, 95, '#d71920', '\u{1F3C1}', r * 0.55, 'RACING CARS', '#ff9a9a', -1); badge(400, 93.5, '#1a7f4b', '\u{1F68C}', r * 0.55, 'BUSES', '#9dffc4', 1); badge(STUNT.startX + 60, 0, '#ffd23f', '\u{1F3C1}', r * 0.7, 'STUNT JUMP', '#5ef0ff');
    badge(-170, 470, '#0e7490', '\u2693', r, 'HARIS PORT', '#7ff0ff'); badge(BANK.x, BANK.z, '#d4a017', '\u{1F3E6}', r * 0.8, 'CITY BANK', '#ffe08a', 1); badge(POLICE.x, POLICE.z, '#2a5bd7', '\u{1F693}', r * 0.8, 'POLICE', '#bcd2ff', 1);
    for (const m of marks || []) badge(m.x, m.z, m.color, m.glyph, r * 0.9);
    if (this.nav) badge(this.nav.x, this.nav.z, '#2f8cff', '\u{1F4CD}', r * 0.95, 'ROUTE', '#9cc8ff');
    for (const h of HOMES) badge(h.x, h.z, h.color, '\u{1F3E0}', r * 0.8, h.name.toUpperCase(), '#fff', h.x < -90 ? -1 : 1);
    for (const o of others || []) { const [px, py] = P(o.x, o.z); g.fillStyle = o.color || '#ff5f5f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, r * 0.55, 0, 7); g.fill(); g.stroke(); }
    if (wi) {
      const f = wi.phase;
      if (wi.circle) { const [cx, cy] = P(wi.circle.x, wi.circle.z); g.fillStyle = f ? 'rgba(40,90,255,.22)' : 'rgba(255,40,40,.16)'; g.strokeStyle = f ? 'rgba(90,140,255,.95)' : 'rgba(255,90,90,.95)'; g.lineWidth = Math.max(3, S / 120); g.beginPath(); g.arc(cx, cy, wi.circle.r * k, 0, 7); g.fill(); g.stroke(); }
      for (const c of wi.cops) { const [px, py] = P(c.x, c.z); g.fillStyle = f ? '#3b6bff' : '#ff3b3b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, c.car ? r * 0.5 : r * 0.35, 0, 7); g.fill(); g.stroke(); }
    }
    { const [px, py] = P(me.x, me.z), a = r * 0.8; g.save(); g.translate(px, py); g.rotate(Math.PI - me.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#13203a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -a * 1.5); g.lineTo(a, a); g.lineTo(0, a * 0.5); g.lineTo(-a, a); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.fillStyle = '#d62828'; g.font = '900 ' + Math.round(S / 28) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('N', S / 2, 6);
  }
}
