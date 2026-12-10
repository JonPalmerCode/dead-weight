import * as THREE from 'three';
import { CharacterModel } from './CharacterModel.js';

const WALK = 2.4, SPRINT = 5.0, SNEAK = 1.2, RADIUS = 0.38;

export class Player {
  constructor(world, input) {
    this.world = world; this.input = input; this.pos = new THREE.Vector3(0, 0, 18); this.yaw = Math.PI; this.vel = new THREE.Vector3();
    this.group = new THREE.Group(); world.scene.add(this.group); this.group.position.copy(this.pos);
    this.aimPoint = new THREE.Vector3(0, 0, 0); this.model = null; this.stamina = 1; this.speed = 0;
  }
  async load(url) {
    this.model = await CharacterModel.create(url, 1.8, new THREE.Color(0.62, 0.66, 0.6));
    this.group.add(this.model.root);
  }
  // camera yaw maps screen-up to world direction; move vector is camera-relative
  update(dt, cam, st) {
    const m = st.move, len = Math.hypot(m.x, m.y);
    let tx = 0, tz = 0;
    if (len > 0.01) { const nx = m.x / Math.max(1, len), ny = m.y / Math.max(1, len); const f = cam.forward, r = cam.right; tx = f.x * ny + r.x * nx; tz = f.z * ny + r.z * nx; }
    const sprinting = st.sprint && len > .1 && this.stamina > .02 && !st.sneak;
    const top = st.sneak ? SNEAK : sprinting ? SPRINT : WALK, target = Math.hypot(tx, tz) * top;
    // smooth accel
    const want = new THREE.Vector3(tx, 0, tz).normalize().multiplyScalar(target);
    const a = Math.min(1, dt * (target > this.speed ? 9 : 12)); this.vel.lerp(want, a);
    this.stamina = THREE.MathUtils.clamp(this.stamina + dt * (sprinting ? -.22 : .12), 0, 1);
    // move + collide in two axis passes for sliding
    this.pos.x += this.vel.x * dt; this.collide(); this.pos.z += this.vel.z * dt; this.collide();
    const lim = this.world.size * 1.7; this.pos.x = THREE.MathUtils.clamp(this.pos.x, -lim, lim); this.pos.z = THREE.MathUtils.clamp(this.pos.z, -lim, lim);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // aim: mouse ray -> ground plane; face aim point (or move direction when aim unavailable)
    if (cam.aimPoint(st, this.aimPoint)) { const dx = this.aimPoint.x - this.pos.x, dz = this.aimPoint.z - this.pos.z; if (dx * dx + dz * dz > .25) this.targetYaw = Math.atan2(dx, dz); }
    else if (this.speed > .2) this.targetYaw = Math.atan2(this.vel.x, this.vel.z);
    if (this.targetYaw !== undefined) { let d = this.targetYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 14); }
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    if (this.model) { const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); const dir = this.speed > .1 ? Math.sign((this.vel.x * fx + this.vel.z * fz) || 1) : 1; this.model.setLocomotion(this.speed, dir); this.model.update(dt); }
  }
  collide() {
    for (const c of this.world.colliders) {
      if (c.r !== undefined) { const dx = this.pos.x - c.x, dz = this.pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + RADIUS; if (d < min && d > 1e-5) { this.pos.x = c.x + dx / d * min; this.pos.z = c.z + dz / d * min; } }
      else {
        const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0), dx = this.pos.x - c.x, dz = this.pos.z - c.z;
        const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; // world -> box-local (matches three.js rotation.y)
        const ox = c.hx + RADIUS - Math.abs(lx), oz = c.hz + RADIUS - Math.abs(lz);
        if (ox > 0 && oz > 0) {
          let nx = lx, nz = lz; if (ox < oz) nx = Math.sign(lx || 1) * (c.hx + RADIUS); else nz = Math.sign(lz || 1) * (c.hz + RADIUS);
          const cs2 = Math.cos(c.rot || 0), sn2 = Math.sin(c.rot || 0); this.pos.x = c.x + nx * cs2 + nz * sn2; this.pos.z = c.z - nx * sn2 + nz * cs2;
        }
      }
    }
  }
}
