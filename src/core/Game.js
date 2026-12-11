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
import { Inventory } from '../entities/Inventory.js';
import { Loot } from '../world/Loot.js';
import { Throwables } from '../entities/Throwables.js';
import { InventoryUI } from '../ui/InventoryUI.js';
import { CONSUMABLES } from '../items/Items.js';
import { Level1 } from '../levels/Level1.js';
import { Overlays } from '../ui/Overlays.js';
import { Minimap } from '../ui/Minimap.js';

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
    this.inv = new Inventory(); this.combat = new Combat(this); this.player.combat = this.combat; this.combat.attach(this.player, this.inv);
    this.loot = new Loot(this); this.loot.setup(this.world); this.throwables = new Throwables(this); this.invUI = new InventoryUI(this);
    this.inv.listeners.push(() => this.hud.renderInv(this.inv)); this.hud.renderInv(this.inv);
    this.inv.onBuilt = () => { this.hud.toast('All gun parts found - pistol assembled (1 round)', 3.2); this.sound.play('pickup'); }; this.inv.onBreak = () => {};
    this.zombies = new ZombieManager(this.world, this.sound, this.gore); await this.zombies.load(); this.zombies.populate(34, this.player.pos, 24, { x0: -70, x1: 60, z0: -105, z1: 55 }); onProgress?.(1);
    this.overlays = new Overlays(this); this.minimap = new Minimap(); this.level = new Level1(this); this.level.build();
    this.hud.toast('Reach the radio tower to the north. Search crates and cars on the way.', 5);
    this.player.onHurt = () => { this.hud.hurt(); this.sound.play('hurt'); this.rig.addShake(0.55); };
    this.player.onDeath = () => { this.sound.play('die'); this.hud.showDeath(true, () => this.restart()); };
    this.spawn = this.player.pos.clone();
    this.rig.target.set(this.player.pos.x, 1.2, this.player.pos.z);
  }
  heal(id) {
    const d = CONSUMABLES[id]; if (!d?.heal || this.player.hp >= this.player.maxHp || !this.inv.take(id, 1)) { if (d?.heal && this.player.hp >= this.player.maxHp) this.hud.toast('Already at full health', 1.2); return; }
    this.player.heal(d.heal); this.sound.play('heal'); this.hud.toast(`${d.name} used`, 1.4);
  }
  handleActions(st) {
    const inv = this.inv, p = this.player;
    if (this.overlays?.open) return;
    if (st.was('inventory')) this.invUI.toggle(); if (st.was('pause') && this.invUI.open) this.invUI.toggle(false);
    if (this.paused) return;
    for (let i = 1; i <= 6; i++) if (st.was('slot' + i)) inv.select(i - 1);
    if (st.was('nextWeapon')) inv.cycle(1); if (st.was('prevWeapon')) inv.cycle(-1);
    if (st.was('heal')) { if (inv.count('medkit') && p.hp < 60) this.heal('medkit'); else if (inv.count('bandage')) this.heal('bandage'); else if (inv.count('medkit')) this.heal('medkit'); else this.hud.toast('No medical supplies', 1.2); }
    if (st.was('throwRock')) { if (inv.take('rocks', 1)) this.throwables.throw('rock', p, p.aimPoint); else this.hud.toast('No rocks - collect some from rubble piles', 1.6); }
    if (st.was('grenade')) { if (inv.take('grenade', 1)) this.throwables.throw('grenade', p, p.aimPoint); else this.hud.toast('No grenades', 1.2); }
  }
  restart() {
    this.hud.showDeath(false); for (const z of this.zombies.list) z.dispose(); this.zombies.list.length = 0; this.zombies.corpses.length = 0; this.zombies.kills = 0;
    this.zombies.populate(34, this.spawn, 24, { x0: -70, x1: 60, z0: -105, z1: 55 }); this.player.reset(this.spawn.x, this.spawn.z); this.canvas.focus(); this.time = 0;
    this.inv.reset(); this.loot.clear(); this.loot.setup(this.world); this.level.reset();
    for (const o of this.throwables.list) o.mesh.removeFromParent(); this.throwables.list.length = 0;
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
    if (this.running && this.inv) this.handleActions(st);
    if (this.running && !this.paused) {
      this.time += dt;
      this.sound.listener.x = this.player.pos.x; this.sound.listener.z = this.player.pos.z;
      this.player.update(dt, this.rig, st);
      this.combat.update(dt, st, this.player, this.zombies, this.gore, this.sound, this.rig, this.hud);
      this.loot.update(dt, this.player, st); this.throwables.update(dt); this.level.update(dt);
      this.objAcc = (this.objAcc || 0) + dt; if (this.objAcc > 0.2) { this.objAcc = 0; this.objectives = this.level.objectives(); this.hud.setObjectives(this.objectives); }
      if (this.objectives) this.minimap.update(dt, this.world, this.player, this.rig, this.zombies, [...this.objectives.main.filter((t) => !t.done).slice(0, 1), ...this.objectives.side.filter((t) => !t.done)].map((t) => t.marker).filter(Boolean));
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
