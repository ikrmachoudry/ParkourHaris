// The backpack screen of the match: the hands (1 bat + 2 guns) on the left, the backpack items on the right.
// Tap an item (or its green USE button) to use it (heal / throw / zoom), tap a gun (or its USE button) to hold it; ONLY the red DROP button (kept well apart from USE, v677) leaves it on the ground. Keyboard: I opens and closes it, 6-0 use items, E swaps a gun on the ground.
import { WEAPONS } from './economy.js';

export const CAP = { med: 4, inject: 4, pills: 6, drink: 6, smoke: 4, shield: 4, molotov: 4, scope: 1, sscope: 1, grenade: 5, vest: 1, helmet: 1, skin: 1, jet: 1, jfuel: 3, gas: 3, oil: 3, flare: 1, silp: 1, silr: 1, sils: 1, comp: 1, extm: 1, grip: 1, stock: 1, sc4: 1, sc2: 1 };
const ITEMS = [
  { k: 'med', icon: '✚', name: 'FIRST AID', info: 'up to 75 health, 6 s', key: 'F', col: '#ff5c5c' },
  { k: 'pills', icon: '💊', name: 'PAIN PILLS', info: '+60 boost, 6 s', key: 'P', col: '#ffa94d' },
  { k: 'drink', icon: '🥤', name: 'ENERGY DRINK', info: '+40 boost, 4 s', key: '', col: '#2f8cff' },
  { k: 'inject', icon: '💉', name: 'ADRENALINE', info: '+100 boost, 3 s', key: 'A', col: '#5ec8ff' },
  { k: 'smoke', icon: '☁', name: 'SMOKE BOMB', info: 'throw: cover for 15 s', key: 'S', col: '#cfd6dc' },
  { k: 'shield', icon: '🛡', name: 'STEEL SHIELD', info: 'throw: a steel wall that stops bullets, 40 s', key: '', col: '#c0c6cc' },
  { k: 'molotov', icon: '🔥', name: 'MOLOTOV', info: 'throw: fire on the ground for 8 s', key: 'O', col: '#ff9a3c' },
  { k: 'grenade', icon: '💣', name: 'GRENADE', info: 'hold, then throw', key: 'G', col: '#8dff6b' },
  { k: 'sscope', icon: '🎯', name: 'TELESCOPE', info: 'Kar98 uses it by itself', key: '', col: '#7fe0ff' },
  { k: 'vest', icon: '🛡', name: 'BODY ARMOR', info: 'takes 30 / 40 / 55% of body hits (Lv 1 / 2 / 3)', key: 'V', col: '#9ad0ff' },
  { k: 'helmet', icon: '⛑', name: 'HELMET', info: 'takes 30 / 40 / 55% of headshots (Lv 1 / 2 / 3)', key: 'H', col: '#b0b8c0' },
  { k: 'jet', icon: '🚀', name: 'JETPACK', info: 'fly roof to roof: press J / tap JET', key: 'J', col: '#ff9a2e' },
  { k: 'jfuel', icon: '⛽', name: 'JET FUEL', info: 'tap: refill the jetpack tank', key: '', col: '#35b6ff' },
  { k: 'gas', icon: '🧯', name: 'GAS CYLINDER', info: 'tap: place it, shoot it = BOOM', key: '', col: '#ff4d3a' },
  { k: 'oil', icon: '🛢', name: 'PETROL CAN', info: 'tap: pour a line, fire it = BOOM', key: '', col: '#f2c230' },
  { k: 'flare', icon: '🔴', name: 'FLARE GUN', info: 'tap outside: red flare = plane + care package', key: '', col: '#ff3a2a' },
  { k: 'comp', icon: '🔧', name: 'COMPENSATOR', info: 'tap: fit / take off - about 15% less recoil', key: '', col: '#2fd8ff' },
  { k: 'grip', icon: '✊', name: 'VERTICAL GRIP', info: 'tap: fit / take off - about 15% less kick-up', key: '', col: '#ff8a2a' },
  { k: 'stock', icon: '🔩', name: 'TACTICAL STOCK', info: 'tap: fit / take off - about 8% less recoil', key: '', col: '#4ee05a' },
  { k: 'sc2', icon: '🔭', name: '2X SCOPE', info: 'tap: fit / take off - rifles zoom 2x when aiming', key: '', col: '#ffa11f' },
  { k: 'sc4', icon: '🔭', name: '4X SCOPE', info: 'tap: fit / take off - rifles zoom 4x when aiming', key: '', col: '#ff4d4d' },
  { k: 'extm', icon: '📦', name: 'EXTENDED MAG', info: 'tap: fit / take off - +10 rounds (rifles, SMG), +6 pistol', key: '', col: '#ffd23a' },
  { k: 'silp', icon: '🔇', name: 'PISTOL / SMG SILENCER', info: 'tap: fit / take off (pistol, revolver, SMG)', key: '', col: '#9aa4b0' },
  { k: 'silr', icon: '🔇', name: 'RIFLE SILENCER', info: 'tap: fit / take off (AK-47, AK-49, M4)', key: '', col: '#a8b4c0' },
  { k: 'sils', icon: '🔇', name: 'SNIPER SILENCER', info: 'tap: fit / take off (sniper rifle)', key: '', col: '#8a96a8' },
  { k: 'skin', icon: '🪖', name: 'MILITARY SKIN', info: 'tap to wear / take off', key: '', col: '#8fbf5a' },
  { k: 'scope', icon: '🔭', name: 'BINOCULARS', info: 'tap to look far, again to put away', key: 'B', col: '#b48cff' },
];
const ATT = { comp: 'comp', extm: 'ext', grip: 'grip', stock: 'stock', sc4: 'sc4', sc2: 'sc2' };
const SILC = { silp: 'p', silr: 'r', sils: 's' };
const CAL = { pistol: '9mm', smg: '9mm', revolver: '7.62', ak: '7.62', ak49: '7.62', m4: '5.56', shotgun: '12 ga', sniper: '.300' };   // v694: the caliber each gun shoots
const GUN_NAME = { pistol: 'PISTOL', revolver: 'REVOLVER', smg: 'SMG', m4: 'M4 RIFLE', shotgun: 'SHOTGUN', ak: 'AK-47', ak49: 'AK-49', sniper: 'SNIPER RIFLE' };

const BTNS = (use) => '<span class="iv-btns"><button type="button" class="iv-use">' + use + '</button><span class="iv-sep"></span><button type="button" class="iv-drop" aria-label="Drop"><b>\u2193</b> DROP</button></span>';   /* v677: USE (green, filled) | divider | DROP (red outline, small) */
const pic = (cs, k, fb) => { const u = cs.icon && cs.icon(k); return u ? '<img alt="" src="' + u + '">' : fb; };
export class Inventory {
  constructor(cs) { this.cs = cs; this.el = null; this.btn = null; this.open = false; }
  isOpen() { return this.open; }
  build() {
    if (this.el) return;
    document.querySelectorAll('#c-inv').forEach((x) => x.remove());   /* v812: the page of an earlier match must not stay behind */
    const el = document.createElement('div'); el.id = 'c-inv'; el.style.display = 'none';
    el.innerHTML = '<div class="iv-box"><div class="iv-h"><b>BACKPACK</b><span class="iv-cap"></span><button type="button" class="iv-x" aria-label="Close">✕</button></div><div class="iv-cols"><div class="iv-col iv-hands"><h4>IN YOUR HANDS</h4><div class="iv-list" data-l="hands"></div></div><div class="iv-col"><h4>ITEMS</h4><div class="iv-list" data-l="items"></div></div></div><div class="iv-hint">TAB = open / close • F first aid • P pain pills • A adrenaline • S smoke • O molotov • G grenade • V armor • H helmet • B binoculars • drag a picture out of the list = drop it</div></div>';
    el.addEventListener('pointerdown', (e) => { if (e.target === el) { e.preventDefault(); this.toggle(false); } });
    el.querySelector('.iv-x').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggle(false); });
    /* v677: ONE delegated TAP handler (acts on finger-UP, only if the finger did not slide): scrolling the list with a finger that started on a button used to USE / DROP the item at once, and the rows are rebuilt while the bag is open so per-row handlers could be lost mid-tap */
    let dn = null;
    el.addEventListener('pointerdown', (e) => { const t = e.target, row = t && t.closest ? t.closest('.iv-row[data-a]') : null; dn = row ? { x: e.clientX, y: e.clientY, row, drop: !!t.closest('.iv-drop'), use: !!t.closest('.iv-use') } : null; if (row) e.preventDefault(); });
    el.addEventListener('pointercancel', () => { dn = null; });
    el.addEventListener('pointerup', (e) => {
      const d = dn; dn = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || !this.open) return; e.preventDefault();
      const t = e.target, endDrop = !!(t && t.closest && t.closest('.iv-drop')); if (d.drop !== endDrop) return;   /* pressed on DROP and lifted elsewhere (or the other way round): nothing happens */
      const cs = this.cs, R = cs.R, a = d.row.dataset.a, id = d.row.dataset.id;
      if (a === 'gun') { if (d.drop) { cs.dropGun(id); return; } R.equip(id); if (d.use) { this.toggle(false); return; } this.render(); }
      else if (a === 'fist') { R.equip('fist'); this.render(); }
      else if (a === 'item') { if (d.drop) { cs.dropItem(id); return; } cs.useItem(id); this.render(); }
    });
    /* v730 PUBG-style DRAG: hold the PICTURE of an item or a gun and pull it out of the list (sideways on a phone, any way with a mouse): let go on the red DROP bar at the bottom of the screen, or outside the panel, and it lands on the ground. A vertical swipe on the picture still scrolls the list, a plain tap still uses the item. */
    let dg = null, ghost = null, zone = null;
    const hotAt = (x, y) => { const r = el.querySelector('.iv-box').getBoundingClientRect(); return y >= window.innerHeight - 72 || x < r.left || x > r.right || y < r.top; };
    const endDrag = (e, doIt) => { const d = dg; dg = null; if (ghost) { ghost.remove(); ghost = null; } if (zone) zone.style.display = 'none'; if (!d || !d.on) return; if (doIt && e && hotAt(e.clientX, e.clientY) && this.open) { const cs = this.cs; if (d.a === 'gun') cs.dropGun(d.id); else cs.dropItem(d.id); this.render(); } };
    el.addEventListener('pointerdown', (e) => { const t = e.target, im = t && t.closest ? t.closest('.iv-row > i') : null, row = im && im.parentElement; if (!row || !row.dataset.a || row.dataset.a === 'fist' || row.classList.contains('empty')) return; dg = { x: e.clientX, y: e.clientY, row, id: row.dataset.id, a: row.dataset.a, on: false, touch: e.pointerType === 'touch', pid: e.pointerId, html: im.innerHTML }; }, true);
    window.addEventListener('pointermove', (e) => {
      if (!dg || e.pointerId !== dg.pid) return; const dx = e.clientX - dg.x, dy = e.clientY - dg.y;
      if (!dg.on) { if (Math.hypot(dx, dy) < 14) return; if (dg.touch && Math.abs(dx) < Math.abs(dy) * 1.2) { dg = null; return; } dg.on = true; dn = null;
        ghost = document.createElement('div'); ghost.id = 'iv-ghost'; ghost.innerHTML = dg.html; document.body.appendChild(ghost);
        if (!zone) { zone = document.createElement('div'); zone.id = 'iv-dz'; zone.textContent = '\u2193  DROP HERE  \u2193'; document.body.appendChild(zone); } zone.style.display = 'flex'; }
      ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; zone.classList.toggle('hot', hotAt(e.clientX, e.clientY));
    }, { passive: true });
    window.addEventListener('pointerup', (e) => { if (dg && e.pointerId === dg.pid) endDrag(e, true); }); window.addEventListener('pointercancel', (e) => { if (dg && e.pointerId === dg.pid) endDrag(e, false); });
    document.body.appendChild(el); this.el = el;
  }
  bag() {   // the round bag button next to the map buttons
    if (this.btn) return;
    document.querySelectorAll('#c-bag').forEach((x) => x.remove());   /* v812 TWO BAG ICONS: every new match built its own bag button and the one of the earlier match stayed in the page (the customise screen and the layout then showed / moved two of them) */
    const b = document.createElement('button'); b.id = 'c-bag'; b.type = 'button'; b.setAttribute('aria-label', 'Backpack'); b.innerHTML = '🎒';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggle(); }); document.body.appendChild(b); this.btn = b;
  }
  showBag(on) { this.bag(); this.btn.style.display = on ? 'flex' : 'none'; if (!on) this.toggle(false); }
  toggle(force) {
    this.build(); const open = force === undefined ? !this.open : !!force; if (open && !(this.cs.spec && this.cs.on && !this.cs.over) && (!this.cs.active || this.cs.dropping)) return;   /* v690: a spectator can open it too (it shows the teammate he watches) */ const was = this.open; this.open = open; this.el.style.display = open ? 'flex' : 'none'; if (was && !open) { document.dispatchEvent(new Event('inv-closed')); swallowTap(); }
    if (open) { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ } this.render(); this.cs.R.fireHeld = false; }
  }
  // v690 SPECTATING: the backpack panel shows what the teammate I watch carries (read only: the numbers come from his packets, see specHud)
  renderSpec() {
    const cs = this.cs, g = cs.mates.get(cs.spec.id), v = g && g.iv, hands = this.el.querySelector('[data-l="hands"]'), items = this.el.querySelector('[data-l="items"]'), hb = this.el.querySelector('.iv-h b'), ht = this.el.querySelector('.iv-hint');
    hands.innerHTML = ''; items.innerHTML = ''; if (hb) { hb.textContent = String((g && g.nm) || 'TEAMMATE').toUpperCase() + "'S BACKPACK"; hb.dataset.sp = '1'; } if (ht) { if (!ht.dataset.t) ht.dataset.t = ht.textContent; ht.textContent = 'You are watching - read only. TAB / the X button closes this panel.'; }
    if (!v) { items.innerHTML = '<div class="iv-row empty"><div><b>WAITING FOR HIS DATA...</b><small>a moment</small></div></div>'; this.el.querySelector('.iv-cap').textContent = ''; return; }
    const G = [[v[12], v[13], v[14]], [v[15], v[16], v[17]]], wp = g.wp || '';
    for (let i = 0; i < 2; i++) { const e = G[i], row = document.createElement('div'); row.className = 'iv-row' + (e[0] ? '' : ' empty') + (e[0] && e[0] === wp ? ' sel' : '');
      row.innerHTML = e[0] ? '<i>' + pic(cs, e[0], '🔫') + '</i><div><b>' + (GUN_NAME[e[0]] || String(e[0]).toUpperCase()) + '</b><small>' + (e[1] | 0) + ' / ' + (e[2] | 0) + (CAL[e[0]] ? ' \u00b7 ' + CAL[e[0]] : ' ammo') + (e[0] === wp ? '  -  IN HIS HANDS' : '') + '</small></div>' : '<i>🔫</i><div><b>GUN SLOT ' + (i + 1) + '</b><small>empty</small></div>'; hands.appendChild(row); }
    const N = { grenade: +v[3] | 0, molotov: +v[4] | 0, smoke: +v[5] | 0, med: +v[6] | 0, pills: +v[7] | 0, inject: +v[8] | 0, scope: +v[9] | 0, sscope: +v[10] | 0, vest: +v[1] | 0, helmet: +v[2] | 0 }; let used = 0;
    for (const it of ITEMS) { if (!(it.k in N)) continue; const n = N[it.k]; if (!n) continue; used += it.k === 'vest' || it.k === 'helmet' ? 1 : n; const row = document.createElement('div'); row.className = 'iv-row item'; row.style.setProperty('--c', it.col);
      row.innerHTML = '<i>' + pic(cs, it.k, it.icon) + '</i><div><b>' + it.name + ((it.k === 'vest' || it.k === 'helmet') ? ' LV' + (((cs.R && cs.R.wallet && cs.R.wallet.cb) ? (it.k === 'vest' ? cs.R.wallet.cb.vestLv : cs.R.wallet.cb.helmLv) : 0) || 2) : '') + '</b><small>' + (it.k === 'vest' || it.k === 'helmet' ? 'condition ' + n : it.info) + '</small></div><em>' + (it.k === 'vest' || it.k === 'helmet' ? '' : 'x' + n) + '</em>'; items.appendChild(row); }
    if (!items.children.length) items.innerHTML = '<div class="iv-row empty"><div><b>NO ITEMS</b><small>his backpack is empty</small></div></div>';
    this.el.querySelector('.iv-cap').textContent = 'HP ' + (+v[0] || 0);
  }
  render() {
    if (!this.el || !this.open) return; const cs = this.cs, R = cs.R, cb = R.wallet && R.wallet.cb; if (!cb) return;
    if (cs.spec) { this.renderSpec(); return; }
    { const hb = this.el.querySelector('.iv-h b'), ht = this.el.querySelector('.iv-hint'); if (hb && hb.dataset.sp) { hb.textContent = 'BACKPACK'; delete hb.dataset.sp; if (ht && ht.dataset.t) ht.textContent = ht.dataset.t; } }
    const hands = this.el.querySelector('[data-l="hands"]'), items = this.el.querySelector('[data-l="items"]'); hands.innerHTML = ''; items.innerHTML = '';
    const gs = cs.guns(); for (let i = 0; i < 2; i++) {
      const w = gs[i], row = document.createElement('div'); row.className = 'iv-row' + (w ? '' : ' empty') + (w && R.weapon === w ? ' sel' : '');
      if (w) { row.dataset.a = 'gun'; row.dataset.id = w; row.innerHTML = '<i>' + pic(cs, w, '🔫') + '</i><div><b>' + GUN_NAME[w] + '</b><small>' + (cb.mag[w] | 0) + ' / ' + (cb.ammo[w] | 0) + (CAL[w] ? ' \u00b7 ' + CAL[w] : ' ammo') + '</small></div>' + BTNS(R.weapon === w ? 'IN HAND' : 'USE'); }   /* v671: USE = take the gun in hand and close the bag; v677: tap the row = hold it, USE = hold + close, DROP is a separate outlined button far from USE */
      else row.innerHTML = '<i>🔫</i><div><b>GUN SLOT ' + (i + 1) + '</b><small>empty</small></div>';
      hands.appendChild(row);
    }
    { const row = document.createElement('div'); row.className = 'iv-row' + (!R.weapon ? ' sel' : ''); row.dataset.a = 'fist'; row.innerHTML = '<i>✊</i><div><b>FISTS</b><small>punch / kick</small></div>'; hands.appendChild(row); }
    let used = 0;
    for (const it of ITEMS) {
      const n = cs.count(it.k); used += n; const row = document.createElement('div'); row.className = 'iv-row item' + (n > 0 ? '' : ' empty') + (it.k === 'scope' && R.telescope ? ' sel' : '') + (SILC[it.k] && cb.silOn && cb.silOn[SILC[it.k]] && n > 0 ? ' sel' : '') + (ATT[it.k] && cb.attOn && cb.attOn[ATT[it.k]] && n > 0 ? ' sel' : '');
      row.style.setProperty('--c', it.col); const arm = (it.k === 'vest' || it.k === 'helmet') && n > 0, alv = arm ? ((it.k === 'vest' ? cb.vestLv : cb.helmLv) || 1) : 0, asp = arm ? cb[it.k === 'vest' ? 'vestSp' : 'helmSp'] : null;   /* v730: the worn armor shows its level + condition, and the spare in the bag */
      row.innerHTML = '<i>' + pic(cs, it.k, it.icon) + '</i><div><b>' + it.name + (arm ? ' LV' + alv : '') + '</b><small>' + (arm ? 'condition ' + Math.round(it.k === 'vest' ? cb.vestHp : cb.helmHp) + (asp ? '  \u00b7  SPARE LV' + asp.lv + ' in the bag - tap USE to swap' : '  \u00b7  a better one goes on by itself') : SILC[it.k] && cb.silOn && cb.silOn[SILC[it.k]] && n > 0 ? 'FITTED - quiet shots, no flash. Tap to take off' : ATT[it.k] && cb.attOn && cb.attOn[ATT[it.k]] && n > 0 ? 'FITTED - tap to take off' : it.info) + '</small></div><em>x' + n + (it.key ? '<u>' + it.key + '</u>' : '') + '</em>' + (n > 0 ? BTNS('USE') : '');   /* v281: EVERY item can be dropped (one at a time) so a teammate can pick it up */
      row.dataset.a = 'item'; row.dataset.id = it.k; items.appendChild(row);
    }
    this.el.querySelector('.iv-cap').textContent = used + ' items';
  }
}

// v361: closing on pointerdown let the finger-up CLICK fall onto the gear button right under the close button and open Settings: swallow taps for a moment after closing
function swallowTap() { const t0 = performance.now(), f = (e) => { if (performance.now() - t0 > 500) { off(); return; } e.stopImmediatePropagation(); e.preventDefault(); }, evs = ['click'], off = () => evs.forEach((n) => window.removeEventListener(n, f, true)); evs.forEach((n) => window.addEventListener(n, f, true)); setTimeout(off, 520); }

const BAG_ICON = '<svg viewBox="0 0 32 32" fill="#fff"><path d="M12.2 5.6a3.8 3.8 0 0 1 7.6 0v.6c3.4.9 5.6 3.8 5.6 7.4v11.2a3.2 3.2 0 0 1-3.2 3.2H9.8a3.2 3.2 0 0 1-3.2-3.2V13.6c0-3.6 2.2-6.5 5.6-7.4z"/><path d="M13.8 5.8a2.2 2.2 0 0 1 4.4 0v.4h-4.4z" fill="#222" opacity=".55"/><rect x="10.4" y="17.6" width="11.2" height="7.2" rx="1.8" fill="#222" opacity=".45"/><rect x="13.6" y="13" width="4.8" height="2.2" rx="1" fill="#222" opacity=".45"/></svg>';
