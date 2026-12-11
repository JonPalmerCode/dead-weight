import * as THREE from 'three';

const G = 18;
// Rocks (R) lure zombies to where they land; grenades (G) explode after a fuse. Both fly in an arc toward the cursor.
export class Throwables {
  constructor(game) {
    this.game = game; this.list = []; this.fx = [];
    this.rockGeo = new THREE.DodecahedronGeometry(0.1, 0); this.rockMat = new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 1, flatShading: true });
    this.gGeo = new THREE.SphereGeometry(0.075, 10, 8); this.gMat = new THREE.MeshStandardMaterial({ color: 0x3f4a35, roughness: 0.6, metalness: 0.4 });
    this.boomMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.smokeMat = new THREE.MeshBasicMaterial({ color: 0x1d1c1b, transparent: true, opacity: 0.55, depthWrite: false });
    this.sphere = new THREE.SphereGeometry(1, 16, 12);
    const sg = game.world.T.splat; this.scorchMat = new THREE.MeshBasicMaterial({ color: 0x050505, map: sg, alphaMap: sg, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
    this.scorchGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.scorches = []; this.light = new THREE.PointLight(0xff9040, 0, 28, 2); game.world.scene.add(this.light); this.lightT = 0;
  }
  throw(kind, player, target) {
    const w = this.game.world, from = new THREE.Vector3(player.pos.x + Math.sin(player.yaw) * 0.4, 1.5, player.pos.z + Math.cos(player.yaw) * 0.4);
    let dx = target.x - from.x, dz = target.z - from.z; const dist = Math.min(Math.hypot(dx, dz), kind === 'rock' ? 18 : 13); const a = Math.atan2(dx, dz); dx = Math.sin(a) * dist; dz = Math.cos(a) * dist;
    const T = Math.max(0.45, Math.min(1.3, dist / 13)), vx = dx / T, vz = dz / T, vy = (0.08 - from.y + 0.5 * G * T * T) / T;
    const mesh = new THREE.Mesh(kind === 'rock' ? this.rockGeo : this.gGeo, kind === 'rock' ? this.rockMat : this.gMat); mesh.castShadow = true; mesh.position.copy(from); w.scene.add(mesh);
    this.list.push({ kind, mesh, vx, vy, vz, fuse: kind === 'grenade' ? 2.1 : 0, landed: false, life: 0, bounces: 0 });
    this.game.sound.play('throw', player.pos.x, player.pos.z);
  }
  update(dt) {
    const zm = this.game.zombies;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i], m = o.mesh; o.life += dt;
      if (!o.landed) {
        o.vy -= G * dt; m.position.x += o.vx * dt; m.position.y += o.vy * dt; m.position.z += o.vz * dt; m.rotation.x += dt * 9; m.rotation.z += dt * 6;
        if (m.position.y <= 0.08) {
          m.position.y = 0.08;
          if (o.kind === 'rock') { this.game.sound.play('rock', m.position.x, m.position.z); zm.makeNoise(m.position.x, m.position.z, 15); o.landed = true; o.vx = o.vz = 0; o.removeAt = o.life + 14; }
          else if (o.bounces < 1) { o.bounces++; o.vy = -o.vy * 0.3; o.vx *= 0.4; o.vz *= 0.4; this.game.sound.play('rock', m.position.x, m.position.z); zm.makeNoise(m.position.x, m.position.z, 8); }
          else { o.landed = true; o.vx = o.vz = 0; }
        }
        // a thrown rock that clips a zombie hurts a little and angers it
        if (o.kind === 'rock' && !o.landed) for (const z of zm.list) { if (!z.alive) continue; if (Math.hypot(z.pos.x - m.position.x, z.pos.z - m.position.z) < z.radius + 0.1 && m.position.y < 1.9) { z.hit(5, Math.sign(o.vx) * 0.5, Math.sign(o.vz) * 0.5, 0.4); this.game.sound.play('hit', z.pos.x, z.pos.z); o.landed = true; o.removeAt = o.life + 8; break; } }
      }
      if (o.kind === 'grenade') { o.fuse -= dt; if (o.fuse <= 0) { this.explode(m.position.x, m.position.z); m.removeFromParent(); this.list.splice(i, 1); continue; } }
      if (o.removeAt && o.life > o.removeAt) { m.removeFromParent(); this.list.splice(i, 1); }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt; const u = f.t / f.dur;
      if (u >= 1) { f.mesh.removeFromParent(); f.mesh.material.dispose(); this.fx.splice(i, 1); continue; }
      if (f.type === 'flash') { f.mesh.scale.setScalar(0.6 + u * f.size); f.mesh.material.opacity = 0.9 * (1 - u) ** 1.5; }
      else { f.mesh.position.y += f.rise * dt; f.mesh.scale.setScalar(0.6 + u * f.size); f.mesh.material.opacity = 0.5 * (1 - u); }
    }
    if (this.lightT > 0) { this.lightT -= dt; this.light.intensity = Math.max(0, this.lightT * 1400); }
  }
  explode(x, z) {
    const g = this.game, R = 6; g.sound.play('boom', x, z, 1.2); g.rig.addShake(Math.max(0.2, 1 - Math.hypot(g.player.pos.x - x, g.player.pos.z - z) / 25) * 1.1);
    g.zombies.makeNoise(x, z, 40);
    for (const zb of g.zombies.list) {
      if (!zb.alive) continue; const dx = zb.pos.x - x, dz = zb.pos.z - z, d = Math.hypot(dx, dz); if (d > R) continue;
      const f = 1 - d / R, dmg = 60 + 190 * f * f, nx = dx / (d || 1), nz = dz / (d || 1); const died = zb.hit(dmg, nx, nz, 3.5); g.gore.burst(zb.pos.x, 1, zb.pos.z, nx, nz, died ? 5 : 2, 1.6); if (died) zb.knock.multiplyScalar(2.5);
    }
    const pd = Math.hypot(g.player.pos.x - x, g.player.pos.z - z); if (pd < R && g.player.alive) g.player.hurt(Math.round(15 + 55 * (1 - pd / R)), x, z);
    // cars near the blast are scorched; nothing else is destroyed yet
    const flash = new THREE.Mesh(this.sphere, this.boomMat.clone()); flash.position.set(x, 1, z); g.world.scene.add(flash); this.fx.push({ type: 'flash', mesh: flash, t: 0, dur: 0.38, size: 6, rise: 0 });
    for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(this.sphere, this.smokeMat.clone()); s.position.set(x + (Math.random() - 0.5) * 2.5, 0.6 + Math.random(), z + (Math.random() - 0.5) * 2.5); g.world.scene.add(s); this.fx.push({ type: 'smoke', mesh: s, t: 0, dur: 1.6 + Math.random(), size: 2.5 + Math.random() * 2, rise: 1.2 + Math.random() }); }
    this.light.position.set(x, 3, z); this.lightT = 0.35;
    const sc = new THREE.Mesh(this.scorchGeo, this.scorchMat); sc.position.set(x, 0.055, z); sc.scale.setScalar(6); sc.rotation.y = Math.random() * 6; g.world.scene.add(sc); this.scorches.push(sc); if (this.scorches.length > 8) this.scorches.shift().removeFromParent();
  }
}
