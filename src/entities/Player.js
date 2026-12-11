import * as THREE from 'three';
import { CharacterModel } from './CharacterModel.js';
import { resolveCircle } from '../core/Collision.js';

const WALK = 2.4, SPRINT = 5.0, SNEAK = 1.2, RADIUS = 0.38;

export class Player {
  constructor(world, input) {
    this.world = world; this.input = input; this.pos = new THREE.Vector3(0, 0, 18); this.yaw = Math.PI; this.vel = new THREE.Vector3();
    this.group = new THREE.Group(); world.scene.add(this.group); this.group.position.copy(this.pos);
    this.aimPoint = new THREE.Vector3(0, 0, 0); this.model = null; this.stamina = 1; this.speed = 0;
    this.maxHp = 100; this.hp = 100; this.alive = true; this.noiseState = 'idle'; this.hurtT = 0; this.invuln = 0; this.hurtDir = 0; this.deathT = 0; this.combat = null; this.chopT = -1; this.onHurt = null; this.onDeath = null;
  }
  async load(url) {
    this.model = await CharacterModel.create(url, 1.8, new THREE.Color(0.62, 0.66, 0.6));
    this.group.add(this.model.root);
  }
  // camera yaw maps screen-up to world direction; move vector is camera-relative
  hurt(dmg, fromX, fromZ) {
    if (!this.alive || this.invuln > 0) return; this.hp = Math.max(0, this.hp - dmg); this.invuln = 0.45; this.hurtT = 0.4; this.hurtDir = Math.atan2(fromX - this.pos.x, fromZ - this.pos.z) - this.yaw;
    this.vel.x -= Math.sin(this.yaw + this.hurtDir) * 2.2; this.vel.z -= Math.cos(this.yaw + this.hurtDir) * 2.2; this.onHurt?.(dmg);
    if (this.hp <= 0) { this.alive = false; this.deathT = 0; this.onDeath?.(); }
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  reset(x, z) { this.hp = this.maxHp; this.alive = true; this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.deathT = 0; this.invuln = 1; this.stamina = 1; this.model.root.rotation.x = 0; this.model.root.position.y = 0; }
  update(dt, cam, st) {
    this.invuln -= dt; this.hurtT -= dt;
    if (!this.alive) return this.updateDead(dt);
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
    this.noiseState = st.sneak ? 'sneak' : this.speed < 0.35 ? 'idle' : sprinting ? 'sprint' : 'walk';
    // aim: mouse ray -> ground plane; face aim point (or move direction when aim unavailable)
    if (cam.aimPoint(st, this.aimPoint)) { const dx = this.aimPoint.x - this.pos.x, dz = this.aimPoint.z - this.pos.z; if (dx * dx + dz * dz > .25) this.targetYaw = Math.atan2(dx, dz); }
    else if (this.speed > .2) this.targetYaw = Math.atan2(this.vel.x, this.vel.z);
    if (this.targetYaw !== undefined) { let d = this.targetYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 14); }
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    if (this.model) { const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw); const dir = this.speed > .1 ? Math.sign((this.vel.x * sx + this.vel.z * sz) || 1) : 1; this.model.setLocomotion(this.speed, dir); this.model.update(dt); const fx = this.model.fx; if (fx) { fx.clear(); this.combat?.pose(fx); if (this.hurtT > 0) { const u = Math.sin((this.hurtT / 0.4) * Math.PI); fx.add('Spine', -0.4 * u, 0, 0); fx.add('Head', -0.3 * u, 0, 0); } if (this.chopT >= 0) { const f = (this.chopT % 0.85) / 0.85, a = f < 0.65 ? f / 0.65 : Math.max(0, 1 - (f - 0.65) / 0.12); fx.add('RightArm', -2.4 * a - 0.5, 0, 0); fx.add('RightForeArm', -0.5 * a, 0, 0); fx.add('Spine', 0.5 * (1 - a) , 0, 0); fx.add('Spine1', 0.3 * (1 - a), 0, 0); } if (st.sneak) { fx.add('Spine', 0.35, 0, 0); fx.add('Spine1', 0.25, 0, 0); fx.add('Head', -0.2, 0, 0); } fx.apply(); } }
  }
  updateDead(dt) {
    this.deathT += dt; const t = Math.min(1, this.deathT / 0.9), r = this.model.root, k = t * t * (3 - 2 * t); r.rotation.x = -k * 1.52; r.position.y = k * 0.16; this.model.mixer.timeScale = 0; 
  }
  collide() { resolveCircle(this.pos, RADIUS, this.world.colliders); }
}
