import * as THREE from 'three';

// Procedural pose layer applied ON TOP of the skeletal animation (after mixer.update).
// This lets one set of Mixamo clips (idle/walk/run) drive attack, stagger, hurt, death, zombie arms
// and limb loss until proper clips are dropped in. Rotations are applied in the bone's parent space.
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _qs = new THREE.Quaternion(), _qsi = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qrel = new THREE.Quaternion(), _qrel2 = new THREE.Quaternion();

export class BodyFX {
  constructor(root) {
    this.bones = {};
    this.root = root; root.traverse((o) => { if (o.isBone) this.bones[o.name.replace('mixamorig', '')] = o; });
    this.pose = {};      // name -> [x,y,z] euler (radians) added this frame
    this.hidden = new Set();
  }
  add(name, x = 0, y = 0, z = 0) { const p = (this.pose[name] ||= [0, 0, 0]); p[0] += x; p[1] += y; p[2] += z; }
  clear() { for (const k in this.pose) { const p = this.pose[k]; p[0] = p[1] = p[2] = 0; } }
  hide(name) { this.hidden.add(name); }
  // Pose angles are given in CHARACTER space (x = left/right, y = up, z = forward; +x pitch leans forward),
  // then converted into each bone's own parent frame, so one description works for every Mixamo bone.
  apply() {
    this.root.updateWorldMatrix(true, true); this.root.getWorldQuaternion(_qs); _qsi.copy(_qs).invert();
    for (const k in this.pose) {
      const b = this.bones[k], p = this.pose[k]; if (!b || (p[0] === 0 && p[1] === 0 && p[2] === 0)) continue;
      _q.setFromEuler(_e.set(p[0], p[1], p[2], 'XYZ'));
      b.parent.getWorldQuaternion(_qp); _qrel.copy(_qsi).multiply(_qp);       // parent orientation in character space
      _qrel2.copy(_qrel).invert(); _qrel2.multiply(_q).multiply(_qrel);        // M = q^-1 * R * q
      b.quaternion.premultiply(_qrel2);
    }
    for (const k of this.hidden) { const b = this.bones[k]; if (b) b.scale.setScalar(0.0001); }
  }
}
