import * as THREE from 'three';
import { Renderer } from '../render/Renderer.js';
import { World } from '../world/World.js';
import { Player } from '../entities/Player.js';
import { CameraRig } from './CameraRig.js';
import { InputManager } from '../input/InputManager.js';
import { KeyboardMouseDevice } from '../input/KeyboardMouseDevice.js';
import { Settings } from './Settings.js';
import { Sound } from '../audio/Sound.js';
import { Gore } from '../fx/Gore.js';
import { ZombieManager } from '../entities/Zombie.js';
import { Combat } from '../entities/Combat.js';
import { HUD } from '../ui/HUD.js';

export class Game {
  constructor(canvas) {
    Settings.load();
    this.canvas = canvas; this.renderer = new Renderer(canvas);
    this.input = new InputManager(); this.kbm = this.input.addDevice(new KeyboardMouseDevice(canvas));
    this.rig = new CameraRig(); this.running = false; this.last = performance.now(); this.fps = 0; this.acc = 0; this.n = 0; this.statsEl = document.getElementById('stats');
    this.showStats = Settings.data.showStats; this.time = 0;
    addEventListener('resize', () => this.renderer.resize());
  }
  async init(onProgress) {
    onProgress?.(0.1); await new Promise((r) => setTimeout(r, 16));
    this.world = new World(this.renderer); onProgress?.(0.5);
    this.renderer.setScene(this.world.scene, this.rig.camera);
    this.renderer.onQuality = () => this.world.applyQuality(this.renderer.cfg); this.world.applyQuality(this.renderer.cfg);
    this.sound = new Sound(); this.gore = new Gore(this.world); this.hud = new HUD();
    this.player = new Player(this.world, this.input);
    await this.player.load('./models/Soldier.glb'); onProgress?.(0.8);
    this.combat = new Combat(this); this.player.combat = this.combat; this.combat.attachWeaponMesh(this.player);
    this.zombies = new ZombieManager(this.world, this.sound, this.gore); await this.zombies.load(); this.zombies.populate(26, this.player.pos); onProgress?.(1);
    this.player.onHurt = () => { this.hud.hurt(); this.sound.play('hurt'); this.rig.addShake(0.55); };
    this.player.onDeath = () => { this.sound.play('die'); this.hud.showDeath(true, () => this.restart()); };
    this.spawn = this.player.pos.clone();
    this.rig.target.set(this.player.pos.x, 1.2, this.player.pos.z);
  }
  restart() {
    this.hud.showDeath(false); for (const z of this.zombies.list) z.dispose(); this.zombies.list.length = 0; this.zombies.corpses.length = 0; this.zombies.kills = 0;
    this.zombies.populate(26, this.spawn); this.player.reset(this.spawn.x, this.spawn.z); this.canvas.focus();
  }
  start() { this.running = true; this.last = performance.now(); this.loop(); }
  loop = () => {
    requestAnimationFrame(this.loop);
    if (this.manual) return; // test hook: lets automated tests drive frames themselves
    const now = performance.now(), dt = Math.min((now - this.last) / 1000, 0.05); this.last = now; this.step(dt);
  };
  step(dt) {
    const st = this.input.poll();
    if (st.was('cycleQuality')) this.renderer.cycleQuality();
    if (st.was('toggleStats')) { this.showStats = !this.showStats; Settings.data.showStats = this.showStats; Settings.save(); }
    if (this.running && !this.paused) {
      this.time += dt;
      this.sound.listener.x = this.player.pos.x; this.sound.listener.z = this.player.pos.z;
      this.player.update(dt, this.rig, st);
      this.combat.update(dt, st, this.player, this.zombies, this.gore, this.sound, this.rig);
      this.zombies.update(dt, this.player, this.rig.camera, this.time);
      this.gore.update(dt); this.hud.update(this.player, this.zombies.kills);
      this.rig.update(dt, this.player, st);
      this.world.followShadow(this.player.pos);
      this.world.sky.material.uniforms.uTime.value = this.time;
      this.world.sky.position.copy(this.rig.camera.position);
    }
    this.input.endFrame();
    this.renderer.adapt(dt, performance.now());
    if (!this.skipRender) this.renderer.render(this.time);
    this.updateStats(dt);
  }
  updateStats(dt) {
    this.acc += dt; this.n++;
    if (this.acc >= 0.5) { this.fps = this.n / this.acc; this.acc = 0; this.n = 0; if (this.statsEl) { const i = this.renderer.r.info.render; this.statsEl.textContent = this.showStats ? `${this.fps.toFixed(0)} fps · ${this.renderer.q} · scale ${this.renderer.pixelScale.toFixed(1)}\ncalls ${i.calls} · tris ${(i.triangles / 1000).toFixed(0)}k` : `${this.fps.toFixed(0)} fps · ${this.renderer.q}`; } }
  }
}
