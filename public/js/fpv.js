/* v794 (WIP, not deployed): the PUBG-style first-person iron-sight view. Right-click aim WITHOUT a scope shows YOUR real gun GLB in 3D from the shooter's eye: the gun comes up from the lower right, tilted a little, the top of the receiver and the rear + front sights lined up, the front sight at the centre of the screen (where the bullets go).
   Drawn as a second pass on top of the normal frame (own camera, own light, depth cleared), so nothing of the world can poke through the gun.
   Gun frame (weaponmodels.js): +z = barrel, +y = up, origin = grip. */
import * as THREE from 'three';
import { makeWeaponModel } from './weaponmodels.js';

/* per gun: A = rear sight top [y, z], F = front sight top [y, z] (gun frame, metres); pv = the point that sits at the centre of the screen and the gun turns about (default F; a gun with its own reflex sight uses the reflex window); x = the gun's centre line when it is not on x = 0 (the shotgun's reflex and barrel sit at x = 0.05); yaw / roll = how far the gun is turned about the front sight (radians: yaw swings the stock to the right, roll leans it); relief = eye distance behind A; sc = size */
export const FPV = {
  ak:      { A: [0.131, 0.20], F: [0.131, 0.60], yaw: 0.12, roll: 0.18, relief: 0.32, sc: 1 },
  ak49:    { A: [0.131, 0.20], F: [0.131, 0.60], yaw: 0.12, roll: 0.18, relief: 0.32, sc: 1 },
  m4:      { A: [0.12, 0.10], F: [0.125, 0.56], yaw: 0.12, roll: 0.18, relief: 0.32, sc: 1 },
  smg:     { A: [0.108, -0.03], F: [0.117, 0.067], yaw: 0.02, roll: 0, relief: 0.55, cut: 0.62, hide: 1, sc: 1 },
  shotgun: { A: [0.103, 0.15], F: [0.088, 0.72], yaw: 0.02, roll: 0, relief: 0.30, pv: [0.103, 0.15], x: 0.05, sc: 1 },
  pistol:  { A: [0.074, 0.0], F: [0.074, 0.16], yaw: 0.12, roll: 0.18, relief: 0.32, sc: 1 },
  revolver:{ A: [0.064, 0.0], F: [0.064, 0.22], yaw: 0.12, roll: 0.18, relief: 0.32, sc: 1 },
};

export class FpvView {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight('#dfe8ff', '#5a5046', 1.6)); const dl = new THREE.DirectionalLight('#fff4e0', 2.4); dl.position.set(-1.2, 2.5, 1.5); this.scene.add(dl);
    this.k = ''; this.g = null; this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.ready = false; this.t = 0;
  }
  /* kind: gun name; the rifles' red dot is removed (this view is the one WITHOUT a scope) */
  set(kind) {
    if (kind === this.k) return; this.k = kind; if (this.g) { this.pivot.remove(this.g); this.g = null; } this.ready = false;
    if (!FPV[kind]) return; const g = makeWeaponModel(kind); this.g = g; this.pivot.add(g); this.tries = 0;
  }
  /* put the gun in the view: eye at the origin looking down -z */
  place(kick = 0, sway = 0) {
    const P = FPV[this.k], g = this.g; if (!P || !g) return; const X = P.x || 0, A = new THREE.Vector3(X, P.A[0], P.A[1]), F = new THREE.Vector3(X, P.F[0], P.F[1]), PV = P.pv ? new THREE.Vector3(X, P.pv[0], P.pv[1]) : F, dir = F.clone().sub(A).normalize(), E = A.clone().addScaledVector(dir, -P.relief);
    const m = new THREE.Matrix4().makeRotationY(Math.PI).multiply(new THREE.Matrix4().makeTranslation(-E.x, -E.y, -E.z));   // eye -> origin, barrel -> -z
    const Fv = PV.clone().applyMatrix4(m), piv = new THREE.Matrix4().makeTranslation(Fv.x, Fv.y, Fv.z), un = new THREE.Matrix4().makeTranslation(-Fv.x, -Fv.y, -Fv.z);
    const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(kick * 0.05, P.yaw + sway, P.roll, 'YXZ'));
    this.pivot.matrixAutoUpdate = false; this.pivot.matrix.copy(piv).multiply(rot).multiply(un).multiply(m); this.pivot.position.set(0, 0, 0); this.pivot.matrixWorldNeedsUpdate = true;
    if (kick) this.pivot.matrix.premultiply(new THREE.Matrix4().makeTranslation(0, 0, kick * 0.025));
    this.pivot.updateMatrixWorld(true); if (this.k !== 'pistol' && this.k !== 'revolver') this.stripDot();
  }
  stripDot() { if (this._strip) return; const rm = []; this.g.traverse((o) => { if (o.name === 'ACOG') rm.push(o); }); if (rm.length) { rm.forEach((o) => o.parent && o.parent.remove(o)); this._strip = true; } }
  draw(renderer, w, h, kick = 0, sway = 0) {
    if (!this.g || (FPV[this.k] && FPV[this.k].hide)) return;   /* v803: hide: only the + crosshair, the gun is not drawn (SMG) */ this.cam.aspect = w / h; { const nr = (FPV[this.k] && FPV[this.k].cut) || 0.01; if (this.cam.near !== nr) this.cam.near = nr; } this.cam.updateProjectionMatrix(); this.place(kick, sway);
    const ac = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.scene, this.cam); renderer.autoClear = ac;
  }
}

