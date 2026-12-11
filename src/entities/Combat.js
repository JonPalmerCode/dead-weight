import * as THREE from 'three';
import { WEAPONS } from '../items/Items.js';
import { buildWeaponMesh } from '../items/WeaponMeshes.js';
import { lineOfSight } from '../core/Collision.js';

const smooth = (t) => t * t * (3 - 2 * t);
const _a = new THREE.Vector3();

// Aimed melee + hitscan gun. Weapon comes from the inventory; durability drops on every swing that connects.
export class Combat {
  constructor(game) { this.game = game; this.inv = null; this.t = -1; this.hitDone = false; this.queued = false; this.hitSet = new Set(); this.mesh = null; this.meshId = null; this.hand = null; this.ws = 1; this.recoil = 0; this.tracers = []; }
  attach(player, inv) {
    this.inv = inv; this.hand = player.model?.fx?.bones.RightHand; if (this.hand) this.ws = this.hand.getWorldScale(new THREE.Vector3()).x || 1;
    const scene = this.game.world.scene;
    this.flash = new THREE.PointLight(0xffc680, 0, 9, 2); scene.add(this.flash); this.flashT = 0;
    this.tracerMat = new THREE.LineBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.9 });
    inv.listeners.push(() => this.refreshMesh()); this.refreshMesh();
  }
  get weapon() { return WEAPONS[this.inv.equipped.id]; }
  refreshMesh() {
    const id = this.inv.equipped.id; if (id === this.meshId || !this.hand) return;
    if (this.mesh) { this.hand.remove(this.mesh); this.mesh = null; }
    this.meshId = id; if (id === 'fists') return;
    const g = new THREE.Group(), m = buildWeaponMesh(id); g.add(m); g.scale.setScalar(1 / this.ws);
    g.rotation.set(0, 0, 0); this.hand.add(g); this.mesh = g;
  }
  get swinging() { return this.t >= 0; }
  update(dt, st, player, zombies, gore, sound, rig, hud) {
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = Math.max(0, this.flashT * 90); }
    for (let i = this.tracers.length - 1; i >= 0; i--) { const tr = this.tracers[i]; tr.life -= dt; tr.line.material.opacity = Math.max(0, tr.life * 6); if (tr.life <= 0) { tr.line.removeFromParent(); tr.line.geometry.dispose(); tr.line.material.dispose(); this.tracers.splice(i, 1); } }
    this.recoil = Math.max(0, this.recoil - dt * 6);
    if (!player.alive || player.busy) { this.t = -1; return; }
    let w = this.weapon;
    const gunReady = w.kind === 'gun' && this.inv.count('ammo') > 0;
    if (w.kind === 'gun' && !gunReady) w = WEAPONS.fists;   // empty gun: pistol-whip with bare hands
    this.active = w;
    if (st.was('primary') || (st.primaryHeld && this.t < 0 && w.kind === 'melee')) this.queued = true;
    if (this.t < 0 && this.queued) {
      this.queued = false;
      if (this.weapon.kind === 'gun' && !gunReady) hud?.toast('Out of ammo', 1.2), sound.play('click');
      if (w.kind === 'gun') { this.fire(player, zombies, gore, sound, rig); this.t = 0; this.hitDone = true; }
      else { this.t = 0; this.hitDone = false; this.hitSet.clear(); sound.play('swing', player.pos.x, player.pos.z, 0.8); }
    }
    if (this.t >= 0) {
      this.t += dt;
      if (!this.hitDone && this.t >= w.windup) { this.hitDone = true; this.strike(w, player, zombies, gore, sound, rig, hud); }
      if (this.t >= w.total) { this.t = -1; this.queued = st.primaryHeld && w.kind === 'melee'; }
    }
  }
  strike(w, player, zombies, gore, sound, rig, hud) {
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw), arc = Math.cos(THREE.MathUtils.degToRad(w.arc)); let any = false, kill = false;
    for (const z of zombies.list) {
      if (!z.alive || this.hitSet.has(z)) continue;
      const dx = z.pos.x - player.pos.x, dz = z.pos.z - player.pos.z, dd = Math.hypot(dx, dz), d = dd - z.radius; if (d > w.reach) continue;
      const dot = (dx * fx + dz * fz) / (dd || 1); if (dot < arc && d > 0.5) continue;
      this.hitSet.add(z); const nx = dx / (dd || 1), nz = dz / (dd || 1), crit = z.state === 'idle' || z.state === 'wander';
      const dmg = w.dmg * (crit ? 2 : 1) * (0.9 + Math.random() * 0.2);
      const died = z.hit(dmg, nx, nz, w.knock); any = true; kill ||= died;
      gore.burst(z.pos.x, 1.15, z.pos.z, nx, nz, (died ? 3 : 1.4) * (w.dmg > 40 ? 1.4 : 1), 1); sound.play(crit || died ? 'crit' : 'hit', z.pos.x, z.pos.z);
      if (!died) gore.decal(z.pos.x + nx * 0.5, z.pos.z + nz * 0.5, 0.5);
    }
    if (any) {
      rig.addShake(kill ? 0.6 : w.shake); zombies.makeNoise(player.pos.x, player.pos.z, w.noise);
      if (this.inv.equipped.id !== 'fists' && this.inv.damageEquipped(1)) { sound.play('break'); hud?.toast(`${WEAPONS[this.inv.lastBroken]?.name || 'Weapon'} broke!`, 2); }
    }
  }
  fire(player, zombies, gore, sound, rig) {
    const w = WEAPONS.pistol; this.inv.take('ammo', 1); sound.play('shot', player.pos.x, player.pos.z); rig.addShake(w.shake); this.recoil = 1;
    const ox = player.pos.x + Math.sin(player.yaw) * 0.5, oz = player.pos.z + Math.cos(player.yaw) * 0.5, dx = Math.sin(player.yaw), dz = Math.cos(player.yaw);
    let best = null, bt = w.range;
    for (const z of zombies.list) { if (!z.alive) continue; const rx = z.pos.x - ox, rz = z.pos.z - oz, t = rx * dx + rz * dz; if (t < 0 || t > bt) continue; const perp = Math.abs(rx * dz - rz * dx); if (perp < z.radius + 0.12 && lineOfSight(ox, oz, z.pos.x, z.pos.z, this.game.world.colliders)) { best = z; bt = t; } }
    let endT = best ? bt : w.range; if (!best) { /* stop tracer at first solid collider */ for (let s = 1; s < w.range; s += 1) { if (!lineOfSight(ox, oz, ox + dx * s, oz + dz * s, this.game.world.colliders)) { endT = s; break; } } }
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ox, 1.25, oz), new THREE.Vector3(ox + dx * endT, 1.25, oz + dz * endT)]);
    const line = new THREE.Line(g, this.tracerMat.clone()); this.game.world.scene.add(line); this.tracers.push({ line, life: 0.12 });
    this.flash.position.set(ox, 1.4, oz); this.flashT = 0.08;
    zombies.makeNoise(player.pos.x, player.pos.z, w.noise);
    if (best) { const died = best.hit(w.dmg, dx, dz, 1.6); gore.burst(best.pos.x, 1.3, best.pos.z, dx, dz, died ? 4 : 2, 1.3); sound.play('hit', best.pos.x, best.pos.z); if (!died) gore.decal(best.pos.x + dx * 0.5, best.pos.z + dz * 0.5, 0.6); rig.addShake(0.4); }
  }
  // procedural arm pose for swing / aiming
  pose(fx) {
    const w = this.active || this.weapon;
    if (this.weapon.kind === 'gun' && this.inv.count('ammo') > 0) { fx.add('RightArm', -1.45 + this.recoil * 0.25, 0, 0); fx.add('RightForeArm', -0.2, 0, 0); fx.add('Spine', 0, 0.2, 0); return; }
    if (!this.swinging) { if (this.inv.equipped.id !== 'fists') { fx.add('RightArm', -0.35, 0, 0); } return; }
    const t = this.t; let a = 0;
    if (t < w.windup) a = smooth(t / w.windup); else a = 1 - smooth(Math.min(1, (t - w.windup) / 0.08)) * 1.9 + smooth(Math.min(1, (t - w.windup - 0.08) / Math.max(0.05, w.total - w.windup - 0.08))) * 0.9;
    const punch = this.inv.equipped.id === 'fists';
    if (punch) { fx.add('RightArm', -1.4 * Math.max(0, 1 - Math.abs(a - 0.1) * 2), 0, 0); fx.add('Spine', 0, 0.3 * a, 0); return; }
    fx.add('RightArm', -2.3 * a - 0.6, 0, 0); fx.add('RightForeArm', -0.5 * a, 0, 0); fx.add('Spine', 0, 0.55 * a - 0.1, 0); fx.add('Spine1', 0, 0.35 * a, 0); fx.add('Head', 0, -0.2 * a, 0);
  }
}
