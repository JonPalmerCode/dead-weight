import * as THREE from 'three';
import { CharacterModel, loadGLB } from './CharacterModel.js';
import { zombieMaterial } from './ZombieMaterial.js';
import { resolveCircle, lineOfSight, insideAny } from '../core/Collision.js';
import { mulberry } from '../world/Textures.js';

// Perception (metres). Sprinting is only a little louder than walking, per design.
const HEAR = { sneak: 4, idle: 5.5, walk: 9, sprint: 11.5 };
const SIGHT = 15, FOV = Math.cos(THREE.MathUtils.degToRad(58));
export const TYPES = {
  walker: { hp: 110, speed: 1.45, dmg: 12, scale: 1.0, windup: 0.6, knock: 1.0, tint: [0.62, 0.7, 0.58] },
  bruiser: { hp: 280, speed: 1.2, dmg: 24, scale: 1.22, windup: 0.85, knock: 0.35, tint: [0.5, 0.52, 0.46] },
};
const _v = new THREE.Vector3(), SEP = 0.75;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t) => t * t * (3 - 2 * t);

export class Zombie {
  constructor(mgr, gltf, x, z, type, rnd) {
    this.mgr = mgr; this.type = TYPES[type]; this.typeName = type; this.rnd = rnd;
    const seed = rnd() * 50, tint = this.type.tint.map((c) => c * (0.9 + rnd() * 0.2));
    const model = (this.model = CharacterModel.fromGLTF(gltf, 1.8, null, (mesh) => zombieMaterial(mesh.material, { tint, seed: Math.floor(seed), gore: 0.35 + rnd() * 0.6, isVisor: mesh.name.includes('visor') })));
    const s = this.type.scale * (0.93 + rnd() * 0.12); this.scale = s;
    this.group = new THREE.Group(); this.group.add(model.root); model.root.scale.setScalar(s); model.root.updateMatrixWorld(true);
    this.group.position.set(x, 0, z); this.pos = this.group.position; this.yaw = rnd() * 6.28; this.group.rotation.y = this.yaw;
    this.hp = this.maxHp = this.type.hp; this.radius = 0.4 * s; this.state = 'idle'; this.t = 0; this.phase = rnd() * 10; this.speedMul = 1;
    this.vel = new THREE.Vector3(); this.knock = new THREE.Vector3(); this.cool = 0; this.noStagger = 0; this.alive = true; this.last = new THREE.Vector3(x, 0, z);
    this.wander = new THREE.Vector3(x, 0, z); this.groanT = 4 + rnd() * 10; this.lostT = 0; this.deathT = 0; this.struck = false; this.stateSpeed = 0;
    this.legLost = false; this.limbs = this.rollLimbs(model);
    this.model.mixer.update(rnd() * 2);
  }
  rollLimbs(model) {
    const r = this.rnd(), out = [], fx = model.fx, b = fx.bones;
    const lose = (name, parentName) => {
      fx.hide(name); const bone = b[name], par = b[parentName]; if (!bone || !par) return;
      const stump = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x4a0606, roughness: 0.3 }));
      const ws = par.getWorldScale(new THREE.Vector3()).x || 1; stump.scale.setScalar(0.075 / ws); stump.position.copy(bone.position); par.add(stump); out.push(name);
    };
    if (r < 0.22) lose('LeftForeArm', 'LeftArm'); else if (r < 0.4) lose('RightForeArm', 'RightArm'); else if (r < 0.46) { lose('LeftArm', 'LeftShoulder'); lose('RightForeArm', 'RightArm'); } else if (r < 0.52) lose('RightArm', 'RightShoulder');
    if (this.rnd() < 0.14) { if (this.rnd() < 0.5) lose('LeftLeg', 'LeftUpLeg'); else lose('RightLeg', 'RightUpLeg'); this.legLost = true; this.speedMul = 0.6; }
    return out;
  }
  get dead() { return !this.alive; }

  // --- perception ---------------------------------------------------------------
  senses(player, world) {
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    const st = player.noiseState, hearR = HEAR[st] * (player.hidden ? 0.5 : 1);
    if (d < hearR) return { d, how: 'hear' };
    if (d < SIGHT * (st === 'sneak' ? 0.55 : 1)) {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); const dot = (dx * fx + dz * fz) / (d || 1);
      if ((dot > FOV || d < 2.5) && lineOfSight(this.pos.x, this.pos.z, player.pos.x, player.pos.z, world.colliders)) return { d, how: 'see' };
    }
    return null;
  }
  alertFrom(x, z) { if (this.state === 'idle' || this.state === 'wander') { this.last.set(x, 0, z); this.setState('alert'); } }
  setState(s) { this.state = s; this.t = 0; this.struck = false; }

  // --- damage -------------------------------------------------------------------
  hit(dmg, dx, dz, knock = 1) {
    if (!this.alive) return false;
    this.hp -= dmg; const k = (0.9 + dmg * 0.02) * knock * this.type.knock; this.knock.set(dx * k * 3, 0, dz * k * 3);
    if (this.state === 'idle' || this.state === 'wander') this.last.copy(this.pos).addScaledVector(_v.set(-dx, 0, -dz), 6);
    if (this.hp <= 0) { this.die(dx, dz); return true; }
    if (this.noStagger <= 0 && dmg >= 8) { this.setState('stagger'); this.noStagger = 1.1; this.staggerDir = Math.atan2(dx, dz); }
    else if (this.state === 'idle' || this.state === 'wander') this.setState('chase');
    return true;
  }
  die(dx, dz) {
    this.alive = false; this.setState('dying'); this.deathT = 0; this.fallDir = this.rnd() < 0.5 ? 1 : -1; this.knock.set(dx * 2.2, 0, dz * 2.2);
    this.mgr.onKill?.(this);
  }

  // --- update -------------------------------------------------------------------
  update(dt, player, world, time) {
    this.t += dt; this.cool -= dt; this.noStagger -= dt; const m = this.model, fx = m.fx; let moveSpeed = 0, desiredYaw = null;
    if (this.state === 'dying' || this.state === 'dead') return this.updateDeath(dt);
    const sense = player.alive ? this.senses(player, world) : null;
    switch (this.state) {
      case 'idle': if (this.t > 2 + this.phase % 3) { this.pickWander(world); this.setState('wander'); } if (sense) this.setState('alert'), this.last.copy(player.pos); break;
      case 'wander': {
        const dx = this.wander.x - this.pos.x, dz = this.wander.z - this.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.6 || this.t > 9) this.setState('idle'); else { desiredYaw = Math.atan2(dx, dz); moveSpeed = 0.55 * this.speedMul; }
        if (sense) this.setState('alert'), this.last.copy(player.pos); break; }
      case 'alert': {   // head snaps up, a moan, then the horde nearby joins in
        if (this.t < dt * 1.5) { this.mgr.sound?.play('alert', this.pos.x, this.pos.z); for (const o of this.mgr.list) if (o !== this && o.alive && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 9) o.alertFrom(this.last.x, this.last.z); }
        desiredYaw = Math.atan2(this.last.x - this.pos.x, this.last.z - this.pos.z); if (this.t > 0.7) this.setState('chase'); break; }
      case 'chase': {
        if (sense) { this.last.copy(player.pos); this.lostT = 0; } else this.lostT += dt;
        const tx = sense ? player.pos.x : this.last.x, tz = sense ? player.pos.z : this.last.z, dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
        desiredYaw = Math.atan2(dx, dz); moveSpeed = this.type.speed * this.speedMul * world.difficulty;
        if (!player.alive) { this.setState('idle'); break; }
        if (sense && d < 1.15 * this.scale + 0.2 && this.cool <= 0 && Math.abs(wrap(desiredYaw - this.yaw)) < 0.7) this.setState('attack');
        else if (!sense && (d < 1 || this.lostT > 6)) { this.pickWander(world); this.setState('wander'); }
        break; }
      case 'attack': {
        const wu = this.type.windup; moveSpeed = 0; desiredYaw = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
        if (this.t > wu && !this.struck) { this.struck = true; const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z); this.mgr.sound?.play('zattack', this.pos.x, this.pos.z); if (d < 1.55 * this.scale + 0.3) player.hurt(this.type.dmg, this.pos.x, this.pos.z); }
        if (this.t > wu + 0.5) { this.cool = 0.9; this.setState('chase'); } break; }
      case 'stagger': moveSpeed = 0; if (this.t > 0.55) this.setState(sense || this.state === 'stagger' ? 'chase' : 'idle'); if (!this.last.lengthSq()) this.last.copy(player.pos); break;
    }
    // heading + motion (turning is deliberately slow so they can be dodged and pulled into lines)
    if (desiredYaw !== null) this.yaw += wrap(desiredYaw - this.yaw) * Math.min(1, dt * (this.state === 'chase' ? 3.6 : 2.4));
    const fwd = moveSpeed; this.vel.set(Math.sin(this.yaw) * fwd, 0, Math.cos(this.yaw) * fwd);
    this.pos.x += (this.vel.x + this.knock.x) * dt; this.pos.z += (this.vel.z + this.knock.z) * dt; this.knock.multiplyScalar(Math.exp(-dt * 7));
    for (const o of this.mgr.list) { if (o === this || !o.alive) continue; const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz, min = SEP * 0.5 * (this.scale + o.scale); if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2), push = (min - d) * 0.5; this.pos.x += dx / d * push; this.pos.z += dz / d * push; } }
    resolveCircle(this.pos, this.radius, world.colliders); this.stateSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.groanT -= dt; if (this.groanT <= 0 && this.state !== 'idle') { this.groanT = 5 + this.rnd() * 9; this.mgr.sound?.play('groan', this.pos.x, this.pos.z); }
    this.group.rotation.y = this.yaw; this.animate(dt, time);
  }
  pickWander(world) { for (let i = 0; i < 6; i++) { const a = this.rnd() * 6.28, d = 3 + this.rnd() * 6, x = this.pos.x + Math.cos(a) * d, z = this.pos.z + Math.sin(a) * d; if (!insideAny(x, z, 0.6, world.colliders)) { this.wander.set(x, 0, z); return; } } this.wander.copy(this.pos); }

  animate(dt, time) {
    const m = this.model, fx = m.fx, s = this.stateSpeed; m.setLocomotion(Math.min(s * 1.25, 3.2), 1); m.update(dt); fx.clear();
    const ph = time * 1.4 + this.phase, aggro = this.state === 'chase' || this.state === 'alert' || this.state === 'attack' ? 1 : 0.35, lean = 0.16 + aggro * 0.2;
    fx.add('Spine', lean * 0.5, Math.sin(ph) * 0.1, Math.sin(ph * 0.7) * 0.07); fx.add('Spine1', lean * 0.6, 0, Math.sin(ph * 1.1) * 0.05); fx.add('Head', 0.1, Math.sin(ph * 0.8) * 0.2, 0.18 + Math.sin(ph) * 0.1);
    const armUp = 1.05 * aggro + 0.2; fx.add('LeftArm', -armUp, 0, 0.1); fx.add('RightArm', -armUp * 0.92, 0, -0.1); fx.add('LeftForeArm', -0.5 * aggro, 0, 0); fx.add('RightForeArm', -0.5 * aggro, 0, 0);
    if (this.legLost) { fx.add('Hips', 0, 0, Math.sin(ph * 2) * 0.12 + 0.12); }
    if (this.state === 'alert') { const u = smooth(Math.min(1, this.t / 0.3)); fx.add('Head', -0.6 * u, 0, 0); fx.add('Spine1', -0.35 * u, 0, 0); fx.add('LeftArm', -0.4 * u, 0, 0); fx.add('RightArm', -0.4 * u, 0, 0); }
    else if (this.state === 'attack') { const wu = this.type.windup, u = this.t < wu ? smooth(this.t / wu) : 1 - smooth(Math.min(1, (this.t - wu) / 0.35)); const strike = this.t >= wu ? smooth(Math.min(1, (this.t - wu) / 0.12)) * (1 - smooth(Math.min(1, (this.t - wu - 0.12) / 0.4))) : 0;
      fx.add('Spine', -0.45 * u + 0.8 * strike, 0, 0); fx.add('Spine1', -0.3 * u + 0.5 * strike, 0, 0); fx.add('LeftArm', -0.7 * u + 0.4 * strike, 0, 0); fx.add('RightArm', -0.7 * u + 0.4 * strike, 0, 0); fx.add('Head', 0.4 * strike, 0, 0); }
    else if (this.state === 'stagger') { const u = Math.sin(Math.min(1, this.t / 0.55) * Math.PI); fx.add('Spine', -0.75 * u, 0, 0.2 * u); fx.add('Spine1', -0.4 * u, 0, 0); fx.add('Head', -0.5 * u, 0, 0.3 * u); fx.add('LeftArm', -1.0 * u, 0, 0.5 * u); fx.add('RightArm', -1.0 * u, 0, -0.5 * u); }
    fx.apply();
  }
  updateDeath(dt) {
    if (this.state === 'dead') return; this.deathT += dt; const t = Math.min(1, this.deathT / 0.9), root = this.model.root, fx = this.model.fx;
    // collapse: knees buckle, fall back (or forward), tiny bounce on landing
    const fall = smooth(t), bounce = t > 0.95 ? 0 : Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 0.78) / 0.2)) * Math.PI)) * 0.05;
    root.rotation.x = -fall * 1.52 * this.fallDir; root.position.y = fall * 0.16 + bounce; root.position.z = 0;
    this.pos.x += this.knock.x * dt; this.pos.z += this.knock.z * dt; this.knock.multiplyScalar(Math.exp(-dt * 5));
    this.model.update(dt * (1 - t)); fx.clear(); fx.add('LeftArm', -0.9 * (1 - t) - 0.3 * t, 0, 0.9 * t); fx.add('RightArm', -0.7 * (1 - t) - 0.3, 0, -0.9 * t); fx.add('Head', -0.4 * t, 0, 0); fx.apply();
    if (t >= 1) { this.state = 'dead'; this.mgr.onSettled?.(this); }
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if (o.isMesh && o.geometry && !o.isSkinnedMesh) o.geometry.dispose?.(); }); this.model.mixer.stopAllAction(); }
}

export class ZombieManager {
  constructor(world, sound, gore) { this.world = world; this.sound = sound; this.gore = gore; this.list = []; this.rnd = mulberry(77); this.corpses = []; this.kills = 0; this.gltf = null; world.difficulty = 1; }
  async load() { this.gltf = await loadGLB('./models/Soldier.glb'); }
  spawn(x, z, type = 'walker') { const zb = new Zombie(this, this.gltf, x, z, type, this.rnd); this.world.scene.add(zb.group); this.list.push(zb); return zb; }
  // groups of 2-5 plus loners, kept out of colliders and away from the start point
  spawnGroup(x, z, n, types = ['walker']) { for (let i = 0; i < n; i++) { const gx = x + (this.rnd() - 0.5) * 5, gz = z + (this.rnd() - 0.5) * 5; if (insideAny(gx, gz, 0.8, this.world.colliders)) continue; this.spawn(gx, gz, (i === 0 && types.includes('bruiser')) || this.rnd() < 0.1 ? 'bruiser' : 'walker'); } }
  populate(count, avoid, minDist = 24, area = { x0: -70, x1: 70, z0: -70, z1: 70 }) {
    let n = 0, tries = 0;
    while (n < count && tries++ < 400) {
      const x = area.x0 + this.rnd() * (area.x1 - area.x0), z = area.z0 + this.rnd() * (area.z1 - area.z0); if (Math.hypot(x - avoid.x, z - avoid.z) < minDist || insideAny(x, z, 1, this.world.colliders)) continue;
      const size = this.rnd() < 0.45 ? 1 : 2 + Math.floor(this.rnd() * 3);
      for (let i = 0; i < size && n < count; i++) { const gx = x + (this.rnd() - 0.5) * 4, gz = z + (this.rnd() - 0.5) * 4; if (insideAny(gx, gz, 0.8, this.world.colliders)) continue; this.spawn(gx, gz, this.rnd() < 0.12 ? 'bruiser' : 'walker'); n++; }
    }
  }
  // anything loud draws zombies: idle ones investigate the spot, wandering ones too (range = metres)
  makeNoise(x, z, r) { if (!r) return; for (const zb of this.list) { if (!zb.alive) continue; const d = Math.hypot(zb.pos.x - x, zb.pos.z - z); if (d < r && (zb.state === 'idle' || zb.state === 'wander')) { zb.last.set(x, 0, z); zb.setState('alert'); } else if (d < r * 0.6 && zb.state === 'chase' && !zb.sensing) zb.last.set(x, 0, z); } }
  nearest(x, z, r) { let best = null, bd = r; for (const zb of this.list) { if (!zb.alive) continue; const d = Math.hypot(zb.pos.x - x, zb.pos.z - z); if (d < bd) { bd = d; best = zb; } } return best; }
  update(dt, player, camera, time) {
    const cx = camera.position.x, cz = camera.position.z;
    for (const z of this.list) {
      const d = Math.hypot(z.pos.x - player.pos.x, z.pos.z - player.pos.z);
      if (z.state === 'dead') continue;
      if (d > 70 && z.alive) { z.group.visible = false; continue; }   // far zombies sleep (no cost)
      z.group.visible = true; z.update(dt, player, this.world, time);
    }
  }
  onKill = (z) => { this.kills++; this.sound?.play('zdeath', z.pos.x, z.pos.z); this.gore.pool(z.pos.x, z.pos.z, 2.2); this.corpses.push(z); if (this.corpses.length > 36) { const old = this.corpses.shift(); old.dispose(); this.list.splice(this.list.indexOf(old), 1); } };
  onSettled = (z) => { this.gore.burst(z.pos.x, 0.3, z.pos.z, 0, 0, 1.5, 0.3); };
}
