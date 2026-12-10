import * as THREE from 'three';

// Third-person camera: above and behind, world-fixed yaw (middle-drag orbits), leads slightly toward the aim point.
export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 600);
    this.yaw = 0; this.pitch = THREE.MathUtils.degToRad(36); this.dist = 9; this.target = new THREE.Vector3(); this.shake = 0;
    this.forward = new THREE.Vector3(0, 0, -1); this.right = new THREE.Vector3(1, 0, 0);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); this._v = new THREE.Vector3(); this._ndc = new THREE.Vector2();
  }
  // world point under the cursor on y=0 (hand height)
  aimPoint(st, out) {
    this._ndc.set(st.aim.x, st.aim.y); this.ray.setFromCamera(this._ndc, this.camera);
    this.plane.constant = -0.9; return !!this.ray.ray.intersectPlane(this.plane, out);
  }
  addShake(a) { this.shake = Math.min(1, this.shake + a); }
  update(dt, player, st) {
    this.yaw -= st.cameraDrag.x * 0.006; this.pitch = THREE.MathUtils.clamp(this.pitch + st.cameraDrag.y * 0.004, .4, 1.1); this.dist = THREE.MathUtils.clamp(this.dist + st.zoom * .8, 5, 14);
    // yaw 0 => camera sits at +Z looking toward -Z. forward/right are ground-plane basis for movement.
    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // look target leads toward aim by up to 3m
    const lead = this._v.set(player.aimPoint.x - player.pos.x, 0, player.aimPoint.z - player.pos.z); const l = lead.length(); if (l > 3) lead.multiplyScalar(3 / l);
    const goal = new THREE.Vector3(player.pos.x + lead.x * .5, 1.2, player.pos.z + lead.z * .5);
    this.target.lerp(goal, 1 - Math.exp(-dt * 6));
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + sp * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this.camera.lookAt(this.target);
    if (this.shake > 0.001) { const s = this.shake * this.shake * .25; this.camera.position.x += (Math.random() - .5) * s; this.camera.position.y += (Math.random() - .5) * s; this.shake *= Math.exp(-dt * 9); }
  }
}
