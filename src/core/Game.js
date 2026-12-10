import * as THREE from 'three';
import { Renderer } from '../render/Renderer.js';
import { World } from '../world/World.js';
import { Player } from '../entities/Player.js';
import { CameraRig } from './CameraRig.js';
import { InputManager } from '../input/InputManager.js';
import { KeyboardMouseDevice } from '../input/KeyboardMouseDevice.js';
import { Settings } from './Settings.js';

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
    this.player = new Player(this.world, this.input);
    await this.player.load('./models/Soldier.glb'); onProgress?.(1);
    this.rig.target.set(this.player.pos.x, 1.2, this.player.pos.z);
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
      this.player.update(dt, this.rig, st);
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
