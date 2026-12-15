// v858 GTA ONLY: the JETPACK of the GTA city (bought in the weapon store). It re-uses the flight physics, flames and sound of the Jang jetpack class (jetpack.js) but is a
// SEPARATE instance with its own HUD (ids g-jetfuel / g-jetbtn), its own ownership (the GTA wallet) and no link to the Jang combat scene or its backpack.
import { Jet } from './jetpack.js';

export class GtaJet extends Jet {
  constructor(R) {
    const own = () => !!(R.wallet && R.wallet.hasJet && R.wallet.hasJet());
    super({ R, get on() { return !R.over && !R.finished; }, dropping: false, get down() { return !!R.downed; }, hp: 100, deadT: 0, get over() { return !!R.over || !!R.finished; }, inv: null, skinHide: false, count: (k) => (k === 'jet' && own() ? 1 : 0), useItem() { /* no fuel cans in GTA */ } });
    this.hudId = 'g-jetfuel'; this.btnId = 'g-jetbtn'; this.last = performance.now();
    for (const id of [this.hudId, this.btnId]) { const e = document.getElementById(id); if (e) e.remove(); }
    this.guard = setInterval(() => { if (performance.now() - this.last > 3500) { if (this.hud) this.hud.style.display = 'none'; if (this.btn) this.btn.style.display = 'none'; } }, 500);   // the city is not running any more (menu / Jang): the bar and the button go away
  }
  canLight(b) {
    if (this.blocked(b)) return 'NOT NOW';
    if (!this.has()) return 'BUY THE JETPACK IN THE WEAPON STORE';
    if (this.fuel < 1) return 'JETPACK RECHARGING  ' + Math.round(this.fuel / 6 * 100) + '%';
    if (!b.grounded && !this.glide) return 'LIGHT THE JETPACK ON THE GROUND';
    return '';
  }
  post(dt, b, g, inp, m) { this.last = performance.now(); super.post(dt, b, g, inp, m); }
}
