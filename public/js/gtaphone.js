// v882 - Punjabi GTA only: every player has a mobile phone. Out of the pocket it sits in the right hand (everybody sees it) and its screen shows the match time;
// the owner also gets a big phone on his own screen. Jang never loads any of this (nothing here runs unless a GTA player takes the phone out).
import * as THREE from 'three';

export const fmtMatch = (s) => {
  s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60, p = (n) => String(n).padStart(2, '0');
  return (h ? h + ':' : '') + p(m) + ':' + p(x);
};

// v883: the city's own clock (daynight.js: the same sky for everybody) as a 12-hour time: 9:40 PM
export const fmtClock = (hour) => { const t = ((Math.floor((hour || 0) * 60) % 1440) + 1440) % 1440, h = Math.floor(t / 60); return (h % 12 || 12) + ':' + String(t % 60).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
// what a phone shows: 'clock|match time'
export const phoneText = (race) => fmtClock(race.dn ? race.dn.hour : 12) + '|' + fmtMatch(race.levelTime);

// ---- the phone in the character's hand
function draw(P, text) {
  const g = P.cv.getContext('2d'), W = P.cv.width, H = P.cv.height;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2563eb'); bg.addColorStop(1, '#0b1230'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const [clock, match] = text.split('|'), [hm, ap] = clock.split(' ');
  g.font = '700 44px system-ui, sans-serif'; g.fillText(hm, W / 2, H * 0.32);
  g.font = '700 26px system-ui, sans-serif'; g.fillText(ap, W / 2, H * 0.46);
  g.font = '700 14px system-ui, sans-serif'; g.fillText('MATCH ' + match, W / 2, H * 0.7);
  P.tex.needsUpdate = true; P.text = text;
}
export function ensurePhone(ch, text) {
  let P = ch._phone;
  if (!P) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group(); grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));   // the same hand frame as the guns: y up, z away from the body
    const body = new THREE.Group(); body.position.set(0, 0.055, 0.035); body.rotation.x = 0.3; grp.add(body);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.18, 0.014), new THREE.MeshStandardMaterial({ color: '#16181d', roughness: 0.4, metalness: 0.5 }));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.168), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.z = -0.0075; scr.rotation.y = Math.PI;   // the screen faces its owner
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.004), new THREE.MeshStandardMaterial({ color: '#5b6472', roughness: 0.2, metalness: 0.8 })); lens.position.set(0.026, 0.063, 0.008);
    body.add(shell, scr, lens); ch.gun.add(grp); ch.wmesh.hphone = grp;
    P = ch._phone = { cv, tex, text: '' };
  }
  if (P.text !== text) draw(P, text);
}

// ---- the button and the big phone on the owner's own screen
const CSS = `
#b-phone{position:fixed;z-index:46;top:max(10px,env(safe-area-inset-top),2vh);left:calc(max(12px,var(--sal,env(safe-area-inset-left)),2vw) + clamp(112px,24vmin,180px) + 10px);width:40px;height:40px;border-radius:50%;border:2px solid rgba(255,255,255,.75);background:rgba(20,24,30,.55);padding:0;display:grid;place-items:center;pointer-events:auto;touch-action:none;cursor:pointer}
body.touch #b-phone{left:calc(max(12px,var(--sal,env(safe-area-inset-left)),2vw) + clamp(128px,33vmin,176px) + 10px)}
body.vc-on #b-phone{margin-left:96px}
#b-phone.on{background:#f59e0b}
#b-phone svg{width:22px;height:22px}
#gphone{position:fixed;z-index:44;top:50%;left:calc(50% + 70px);transform:translateY(-50%);height:min(56vh,270px);aspect-ratio:9/17;box-sizing:border-box;padding:7px;border-radius:24px;background:#111319;border:2px solid #4a5160;box-shadow:0 10px 30px rgba(0,0,0,.55);pointer-events:auto;font-family:system-ui,sans-serif}
#gphone .scr{position:relative;width:100%;height:100%;border-radius:17px;background:linear-gradient(#2563eb,#0b1230);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;overflow:hidden}
#gphone .notch{position:absolute;top:6px;width:34%;height:9px;border-radius:9px;background:#111319}
#gphone b{font-size:min(9vh,38px);font-variant-numeric:tabular-nums;line-height:1.1;white-space:nowrap}
#gphone b u{text-decoration:none}
#gphone b i{font-style:normal;font-size:.48em;margin-left:3px}
#gphone span{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:10px}
#gphone small{font-size:11px;font-weight:700;letter-spacing:1px;opacity:.85}
#gphone em{font-style:normal;font-size:12px;font-weight:700;position:absolute;bottom:12px;opacity:.9;max-width:90%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gphone button{position:absolute;top:18px;right:6px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.4);color:#fff;font:700 14px system-ui;cursor:pointer;touch-action:none}
`;
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.5h3"/></svg>';
export class PhoneHud {
  constructor(onToggle) {
    if (!document.getElementById('gphone-css')) { const s = document.createElement('style'); s.id = 'gphone-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.onToggle = onToggle; this.text = ''; this.panel = null;
    this.btn = document.createElement('button'); this.btn.id = 'b-phone'; this.btn.title = 'Phone (U)'; this.btn.setAttribute('aria-label', 'Phone'); this.btn.innerHTML = ICON;
    this.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.onToggle(); });
    document.body.appendChild(this.btn);
  }
  show(on, name) {
    this.btn.classList.toggle('on', on);
    if (!on) { if (this.panel) this.panel.remove(); this.panel = null; return; }
    if (this.panel) return;
    const d = this.panel = document.createElement('div'); d.id = 'gphone';
    d.innerHTML = '<div class="scr"><div class="notch"></div><b><u></u><i></i></b><span></span><small>MATCH TIME</small><em></em><button aria-label="Put phone away">&#10005;</button></div>';
    d.querySelector('em').textContent = name || ''; this.paint(d);
    d.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target.tagName === 'BUTTON') { e.preventDefault(); this.onToggle(); } });
    document.body.appendChild(d);
  }
  paint(d) { const [clock = '', match = ''] = this.text.split('|'), [hm = '', ap = ''] = clock.split(' '); d.querySelector('u').textContent = hm; d.querySelector('i').textContent = ap; d.querySelector('span').textContent = match; }
  time(text) { if (text === this.text) return; this.text = text; if (this.panel) this.paint(this.panel); }
  visible(v) { this.btn.style.display = v ? '' : 'none'; }
  dispose() { this.show(false); this.btn.remove(); }
}
