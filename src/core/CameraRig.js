import * as THREE from 'three';

// Third-person camera: above and behind, world-fixed yaw (middle-drag orbits), leads slightly toward the aim point.
export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 600);
    this.yaw = 0; this.pitch = THREE.MathUtils.degToRad(56); this.dist = 11.5; this.target = new THREE.Vector3(); this.shake = 0;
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
    if (!st.aimActive) st = { ...st, aim: { x: 0, y: 0 } };
    this.yaw -= st.cameraDrag.x * 0.006; this.pitch = THREE.MathUtils.clamp(this.pitch + st.cameraDrag.y * 0.004, .5, 1.35); this.dist = THREE.MathUtils.clamp(this.dist + st.zoom * .8, 6, 18);
    // yaw 0 => camera sits at +Z looking toward -Z. forward/right are ground-plane basis for movement.
    this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    // The view drifts toward the cursor: lead is based on where the cursor sits on screen (not on world aim point), so it cannot feed back on itself.
    const kx = 3.4, ky = 3.0, dead = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88;
    const gx = player.pos.x + this.right.x * dead(st.aim.x) * kx + this.forward.x * dead(st.aim.y) * ky, gz = player.pos.z + this.right.z * dead(st.aim.x) * kx + this.forward.z * dead(st.aim.y) * ky;
    const goal = new THREE.Vector3(gx, 1.2, gz);
    this.target.lerp(goal, 1 - Math.exp(-dt * 4.5));
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + sp * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this.camera.lookAt(this.target);
    if (this.shake > 0.001) { const s = this.shake * this.shake * .25; this.camera.position.x += (Math.random() - .5) * s; this.camera.position.y += (Math.random() - .5) * s; this.shake *= Math.exp(-dt * 9); }
  }
}
