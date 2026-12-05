import * as THREE from 'three';
import { propModel } from './props.js';
// v727: the FLARE GUN model (models/props/flaregun.glb: "Flare gun" by Lazy Hanby, CC BY 4.0, Sketchfab). The file is 4.1 units long with the barrel along +x and the grip hanging down -y:
// this wraps it so the barrel points +z (the gun frame of the game), y is up, it is `len` metres long and its middle (or, for `inHand`, the grip) is the origin.
export function flareGunModel(len = 0.26, inHand = false) {
  const g = new THREE.Group(), m = propModel('flaregun'); if (!m) return g;
  const w = new THREE.Group(); w.add(m); m.position.set(0.018 + (inHand ? 0.85 : 0), 0.137 + (inHand ? 0.75 : 0), 0); w.scale.setScalar(len / 4.105); w.rotation.y = -Math.PI / 2; g.add(w); return g;
}
