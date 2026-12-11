import * as THREE from 'three';

// Aimed melee. The swing has a wind-up, an active frame (where hits land) and a recovery.
// Weapons arrive in checkpoint 3; for now the player carries a plank so the combat loop can be tuned.
export const STARTER = { name: 'Plank', dmg: 22, reach: 2.15, arc: 62, windup: 0.18, total: 0.55, knock: 1, shake: 0.28 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t) => t * t * (3 - 2 * t);

export class Combat {
  constructor(game) { this.game = game; this.weapon = STARTER; this.t = -1; this.hitDone = false; this.queued = false; this.hitSet = new Set(); this.mesh = null; }
  attachWeaponMesh(player) {
    const hand = player.model?.fx?.bones.RightHand; if (!hand) return;
    const ws = hand.getWorldScale(new THREE.Vector3()).x || 1;
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 0.9 });
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.03), mat); plank.position.y = 0.3; plank.castShadow = true; g.add(plank);
    const nail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.012), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.4 })); nail.position.set(0, 0.62, 0.02); g.add(nail);
    g.scale.setScalar(1 / ws); g.rotation.set(0, 0, 0); hand.add(g); this.mesh = g;
  }
  get swinging() { return this.t >= 0; }
  update(dt, st, player, zombies, gore, sound, rig) {
    if (!player.alive) { this.t = -1; return; }
    if (st.was('primary') || (st.primaryHeld && this.t < 0)) this.queued = true;
    if (this.t < 0 && this.queued) { this.t = 0; this.hitDone = false; this.hitSet.clear(); this.queued = false; sound.play('swing', player.pos.x, player.pos.z, 0.8); }
    if (this.t >= 0) {
      this.t += dt; const w = this.weapon;
      if (!this.hitDone && this.t >= w.windup) { this.hitDone = true; this.strike(player, zombies, gore, sound, rig); }
      if (this.t >= w.total) { this.t = -1; this.queued = st.primaryHeld; }
    }
  }
  strike(player, zombies, gore, sound, rig) {
    const w = this.weapon, fx = Math.sin(player.yaw), fz = Math.cos(player.yaw), arc = Math.cos(THREE.MathUtils.degToRad(w.arc)); let any = false, kill = false;
    for (const z of zombies.list) {
      if (!z.alive || this.hitSet.has(z)) continue;
      const dx = z.pos.x - player.pos.x, dz = z.pos.z - player.pos.z, d = Math.hypot(dx, dz) - z.radius; if (d > w.reach) continue;
      const dot = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1); if (dot < arc && d > 0.5) continue;
      this.hitSet.add(z); const nx = dx / (Math.hypot(dx, dz) || 1), nz = dz / (Math.hypot(dx, dz) || 1), crit = !z.noticed && (z.state === 'idle' || z.state === 'wander');
      const dmg = w.dmg * (crit ? 2 : 1) * (0.9 + Math.random() * 0.2);
      const died = z.hit(dmg, nx, nz, w.knock); any = true; kill ||= died;
      gore.burst(z.pos.x, 1.15, z.pos.z, nx, nz, died ? 3 : 1.4, 1); sound.play(crit || died ? 'crit' : 'hit', z.pos.x, z.pos.z);
      if (!died) gore.decal(z.pos.x + nx * 0.5, z.pos.z + nz * 0.5, 0.5);
    }
    if (any) rig.addShake(kill ? 0.6 : w.shake);
  }
  // procedural swing pose for the player's right arm / torso
  pose(fx) {
    if (!this.swinging) return; const w = this.weapon, t = this.t;
    let a = 0;   // 0..1 amount of raised, 1 = fully wound up overhead, negative = follow through
    if (t < w.windup) a = smooth(t / w.windup); else a = 1 - smooth(Math.min(1, (t - w.windup) / 0.08)) * 1.9 + smooth(Math.min(1, (t - w.windup - 0.08) / (w.total - w.windup - 0.08))) * 0.9;
    fx.add('RightArm', -2.3 * a - 0.6, 0, 0); fx.add('RightForeArm', -0.5 * a, 0, 0); fx.add('Spine', 0, 0.55 * a - 0.1, 0); fx.add('Spine1', 0, 0.35 * a, 0); fx.add('Head', 0, -0.2 * a, 0);
  }
}
