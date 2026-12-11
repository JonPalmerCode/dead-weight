import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxGeo } from '../world/Props.js';
import { CharacterModel, loadGLB } from '../entities/CharacterModel.js';

// MAP 1 - THE RADIO TOWER
// Main: find the compound key (old building) -> open the gate -> use the radio -> learn something important is in the city.
// Side: a survivor is barricaded in a shed. Find an axe (searching cars/crates), chop through the boards, get grenades.
const COMP = { x: 30, z: -95, half: 11 };
const GATE = { x: 30, z: COMP.z + COMP.half };
const TERMINAL = { x: 30, z: -100.4 };
const SHED = { x: -30, z: -62 };
const BUILDING = { x: 14, z: -42 };

const TRANSMISSION = `...-ceiver... can you hear me? Come in. This is Captain Harlow, Meridian relay.

You made it to the tower. Good. Listen carefully, because this channel won't stay up for long.

This didn't start in the wild. It started in the city, at the Halden Biotech labs. Their research team had a working cure, and it is locked on a hard drive inside that building.

Find the drive. Get it to a working computer. Everything else depends on it.

Stay off the main streets. The quiet ones are the worst.

Meridian relay, out.`;

export class Level1 {
  constructor(game) { this.game = game; this.state = null; }
  build() {
    const g = this.game, w = g.world, P = w.props, r = w.rnd;
    this.meshes = []; this.state = { gateOpen: false, radioUsed: false, survivorSeen: false, barricadeSeen: false, freed: false, complete: false, sentHelp: false };
    // ---- radio compound fence
    const c = COMP, S = c.half, add = (o) => { w.scene.add(o); this.meshes.push(o); return o; };
    [[c.x - 5.5 - 2, c.z + S, 0, 9], [c.x + 5.5 + 2, c.z + S, 0, 9], [c.x, c.z - S, 0, 22], [c.x - S, c.z, Math.PI / 2, 22], [c.x + S, c.z, Math.PI / 2, 22]].forEach(([x, z, rot, len]) => w.place(P.fence(len, r, false), x, z, rot));
    // gate (hinged on the west post)
    this.gatePivot = new THREE.Group(); this.gatePivot.position.set(GATE.x - 2, 0, GATE.z); const gf = P.fence(4, r, false); gf.position.x = 2; this.gatePivot.add(gf);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .1), P.mats.metal); this.gatePivot.add(bar); w.scene.add(this.gatePivot);
    this.gateCollider = w.addCollider({ x: GATE.x, z: GATE.z, hx: 2, hz: .25, rot: 0 });
    // ---- transmission mast (merged lattice)
    this.buildMast(w, c.x - 5, c.z + 5);
    // ---- radio hut with the terminal
    const hut = new THREE.Group(), hx = c.x, hz = -100, W = 6, D = 4, H = 2.8, t = .3; hut.position.set(hx, 0, hz); w.scene.add(hut); this.meshes.push(hut);
    const wall = (x, z, ww, dd, h = H) => { const m = new THREE.Mesh(boxGeo(ww, h, dd, 2), P.mats.concrete); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; hut.add(m); w.addCollider({ x: hx + x, z: hz + z, hx: ww / 2, hz: dd / 2, rot: 0 }); };
    wall(0, -D / 2, W, t); wall(-W / 2, 0, t, D); wall(W / 2, 0, t, D); wall(-W / 2 + 1.1, D / 2, 2.2, t); wall(W / 2 - 1.1, D / 2, 2.2, t);
    const lint = new THREE.Mesh(boxGeo(1.6, H - 2.2, t, 2), P.mats.concrete); lint.position.set(0, 2.2 + (H - 2.2) / 2, D / 2); hut.add(lint);
    const roof = new THREE.Mesh(boxGeo(W + .5, .25, D + .5, 2), P.mats.concrete); roof.position.set(0, H + .12, 0); roof.castShadow = true; hut.add(roof);
    const desk = new THREE.Mesh(boxGeo(2.6, .9, .8, 1), P.mats.wood); desk.position.set(0, .45, -D / 2 + .65); desk.castShadow = true; hut.add(desk); w.addCollider({ x: hx, z: hz - D / 2 + .65, hx: 1.3, hz: .4, rot: 0 });
    this.screenMat = new THREE.MeshBasicMaterial({ color: 0x55ff99 });
    const scr = new THREE.Mesh(new THREE.BoxGeometry(.7, .45, .05), this.screenMat); scr.position.set(-.4, 1.3, -D / 2 + .45); hut.add(scr);
    const rad = new THREE.Mesh(boxGeo(.9, .35, .5, 1), new THREE.MeshStandardMaterial({ color: 0x2c3a2c, roughness: .5, metalness: .4 })); rad.position.set(.7, 1.08, -D / 2 + .6); hut.add(rad);
    const lamp = new THREE.PointLight(0x7dffb0, 4, 7, 1.8); lamp.position.set(0, 2.2, -.8); hut.add(lamp);
    w.mapFeatures.push({ type: 'rect', x: c.x, z: c.z, w: 22, d: 22, fill: '#272e26', outline: '#c9bd8e' }, { type: 'rect', x: hx, z: hz, w: W, d: D, fill: '#8d8d7d' });
    this.buildShed(w, P, r);
    // ---- survivor NPC
    this.buildSurvivor();
    this.registerInteractables();
    // ---- extra zombie groups guarding the way
    const zm = g.zombies; zm.spawnGroup(22, -76, 4); zm.spawnGroup(40, -77, 4, ['bruiser']); zm.spawnGroup(BUILDING.x - 6, BUILDING.z + 12, 3); zm.spawnGroup(SHED.x + 10, SHED.z + 8, 3); zm.spawnGroup(c.x, c.z + 4, 3); zm.spawnGroup(2, -60, 3);
  }
  buildMast(w, mx, mz) {
    const parts = [], H = 34, levels = 11, col = (geo, hex) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(hex); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
    const strut = (a, b, rad, hex) => { const dir = b.clone().sub(a), len = dir.length(), g = new THREE.CylinderGeometry(rad, rad, len, 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); const mid = a.clone().add(b).multiplyScalar(.5); g.translate(mid.x, mid.y, mid.z); parts.push(col(g.toNonIndexed(), hex)); };
    const half = (y) => 1.7 - (1.35 * y) / H, corner = (y, i) => new THREE.Vector3([-1, 1, 1, -1][i] * half(y), y, [-1, -1, 1, 1][i] * half(y));
    for (let k = 0; k < levels; k++) {
      const y0 = (k * H) / levels, y1 = ((k + 1) * H) / levels, band = k % 2 ? 0xd8d4c8 : 0xb03a2e;
      for (let i = 0; i < 4; i++) { strut(corner(y0, i), corner(y1, i), .09, band); strut(corner(y1, i), corner(y1, (i + 1) % 4), .045, 0x9a9a96); strut(corner(y0, i), corner(y1, (i + 1) % 4), .04, 0x8c8c88); strut(corner(y0, (i + 1) % 4), corner(y1, i), .04, 0x8c8c88); }
    }
    strut(new THREE.Vector3(0, H, 0), new THREE.Vector3(0, H + 5, 0), .06, 0xb03a2e);
    const geo = mergeGeometries(parts), mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .45 })); mesh.position.set(mx, 0, mz); mesh.castShadow = true; w.scene.add(mesh); this.meshes.push(mesh);
    this.beacon = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); this.beacon.position.set(mx, H + 5.2, mz); w.scene.add(this.beacon); this.meshes.push(this.beacon);
    const slab = new THREE.Mesh(boxGeo(7, .15, 7, 2), w.props.mats.concrete); slab.position.set(mx, .07, mz); slab.receiveShadow = true; w.scene.add(slab); this.meshes.push(slab);
    for (let i = 0; i < 4; i++) w.addCollider({ x: mx + [-1, 1, 1, -1][i] * 1.7, z: mz + [-1, -1, 1, 1][i] * 1.7, r: .3 });
  }
  buildShed(w, P, r) {
    const sh = new THREE.Group(), x = SHED.x, z = SHED.z, W = 5, D = 4, H = 2.6, t = .2; sh.position.set(x, 0, z); w.scene.add(sh); this.meshes.push(sh);
    const wall = (lx, lz, ww, dd) => { const m = new THREE.Mesh(boxGeo(ww, H, dd, 1.5), P.mats.wood); m.position.set(lx, H / 2, lz); m.castShadow = m.receiveShadow = true; sh.add(m); w.addCollider({ x: x + lx, z: z + lz, hx: ww / 2, hz: dd / 2, rot: 0 }); };
    wall(-W / 2, 0, t, D); wall(0, -D / 2, W, t); wall(0, D / 2, W, t);
    const roof = new THREE.Mesh(boxGeo(W + .6, .2, D + .6, 1.5), P.mats.metal); roof.position.set(0, H + .1, 0); roof.rotation.z = .05; roof.castShadow = true; sh.add(roof);
    // east wall = the barricaded doorway (planks nailed across the open side)
    this.planks = []; const pm = P.mats.wood;
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(boxGeo(.12, .28, 2.6 + r() * .3, 1), pm); p.position.set(W / 2, .3 + i * .42, (r() - .5) * .2); p.rotation.set((r() - .5) * .08, 0, (r() - .5) * .14); p.castShadow = true; sh.add(p); this.planks.push({ m: p, y: p.position.y, rot: p.rotation.clone() }); }
    this.barricadeCollider = w.addCollider({ x: x + W / 2, z, hx: .25, hz: 1.4, rot: 0 }); this.shed = sh;
    w.mapFeatures.push({ type: 'rect', x, z, w: W, d: D, fill: '#6b5a40' });
  }
  async buildSurvivor() {
    const g = this.game; await loadGLB('./models/Soldier.glb').then((gltf) => {
      const tint = new THREE.Color(0.55, 0.65, 0.95);
      this.npc = CharacterModel.fromGLTF(gltf, 1.8, null, (mesh) => { const m = mesh.material.clone(); if (!mesh.name.includes('visor')) m.color.multiply(tint); return m; });
      this.npcGroup = new THREE.Group(); this.npcGroup.add(this.npc.root); g.world.scene.add(this.npcGroup); this.meshes.push(this.npcGroup); this.resetSurvivor();
    });
  }
  resetSurvivor() { if (!this.npcGroup) return; this.npcGroup.visible = true; this.npcGroup.position.set(SHED.x - 1.2, 0, SHED.z); this.npcGroup.rotation.y = Math.PI / 2; this.npcGroup.scale.setScalar(1); this.npcState = 'trapped'; this.npcT = 0; this.npcWalk = 0; }
  registerInteractables() {
    const g = this.game, L = g.loot, st = () => this.state;
    this.gateI = L.addCustom({ x: GATE.x, z: GATE.z + 1.2, reach: 3, prompt: (G) => (st().gateOpen ? null : G.inv.count('tower_key') ? 'Unlock the gate (Tower key)' : 'Locked gate - find the tower key'), act: (G) => { if (!G.inv.count('tower_key')) { G.hud.toast('The gate is padlocked. Look for the key.', 2.2); G.sound.play('click'); return; } G.inv.take('tower_key', 1); this.openGate(); } });
    this.barI = L.addCustom({ x: SHED.x + 3.2, z: SHED.z, reach: 2.6, prompt: (G) => (st().freed ? null : this.hasAxe() ? 'Chop through the barricade (axe)' : 'Barricaded door - you need an axe'), act: (G, P, LL) => this.chop(G, P, LL) });
    this.radioI = L.addCustom({ x: TERMINAL.x, z: TERMINAL.z + 0.2, reach: 2.6, prompt: () => (st().complete ? 'Use the radio again' : 'Use the radio'), act: () => this.useRadio() });
  }
  hasAxe() { return this.game.inv.weapons.some((w, i) => w?.id === 'axe' && i < this.game.inv.slots); }
  openGate() { this.state.gateOpen = true; this.game.world.removeCollider(this.gateCollider); this.game.sound.play('hit'); this.game.hud.toast('Gate unlocked', 2); this.gateT = 0; this.game.zombies.makeNoise(GATE.x, GATE.z, 14); }
  chop(G, P, L) {
    const inv = G.inv; if (!this.hasAxe()) { this.state.barricadeSeen = true; G.hud.toast('Thick boards, nailed solid. You need something heavy - an axe.', 2.8); return; }
    const i = inv.weapons.findIndex((w) => w?.id === 'axe'); if (i !== inv.sel) inv.select(i);
    P.targetYaw = Math.atan2(SHED.x + 2.5 - P.pos.x, SHED.z - P.pos.z); P.chopT = 0;
    L.startAction(this.barI, 3.4, { name: 'Chopping', onTick: (t, dt) => { P.chopT = t; if (Math.floor(t / 0.85) !== Math.floor((t - dt) / 0.85)) { G.sound.play('hit', SHED.x, SHED.z); G.rig.addShake(0.22); G.zombies.makeNoise(SHED.x, SHED.z, 13); } }, onDone: () => { P.chopT = -1; this.freeSurvivor(); } });
  }
  freeSurvivor() {
    const G = this.game, s = this.state; s.freed = true; G.inv.damageEquipped(3); G.sound.play('crit'); G.rig.addShake(0.5);
    for (const p of this.planks) p.fall = 1; G.world.removeCollider(this.barricadeCollider); this.npcState = 'thanks'; this.npcT = 0;
    G.hud.toast('Survivor: "Thank you! Take these - I do not need them where I am going."', 4.5);
    G.loot.give({ id: 'grenade', n: 4 }, { x: SHED.x + 3, z: SHED.z });
  }
  useRadio() {
    const G = this.game, s = this.state; s.radioUsed = true; G.sound.play('click');
    G.overlays.transmission('Incoming transmission - 118.4 MHz', TRANSMISSION, () => {
      if (!s.complete) { s.complete = true; this.finish(); } else G.overlays.show(false);
    });
  }
  finish() {
    const G = this.game, t = Math.floor(G.time), mm = Math.floor(t / 60), ss = String(t % 60).padStart(2, '0');
    G.overlays.complete({ title: 'Map 1 complete', sub: 'The Radio Tower', stats: [`Zombies killed: ${G.zombies.kills}`, `Time: ${mm}:${ss}`, `Survivor rescued: ${this.state.freed ? 'Yes' : 'No'}`, `Next: the city - find the Halden Biotech hard drive`], buttons: [['Keep exploring', () => G.overlays.show(false)], ['Restart map', () => { G.overlays.show(false); G.restart(); }], ['Map 2: The City (next checkpoint)', () => {}, true]] });
  }
  reset() {
    const w = this.game.world; this.state = { gateOpen: false, radioUsed: false, survivorSeen: false, barricadeSeen: false, freed: false, complete: false, sentHelp: false };
    this.gatePivot.rotation.y = 0; if (!w.colliders.includes(this.gateCollider)) w.colliders.push(this.gateCollider);
    for (const p of this.planks) { p.fall = 0; p.m.position.y = p.y; p.m.rotation.copy(p.rot); p.m.position.x = 2.5; p.m.visible = true; } if (!w.colliders.includes(this.barricadeCollider)) w.colliders.push(this.barricadeCollider);
    this.resetSurvivor(); this.registerInteractables();
    const zm = this.game.zombies; zm.spawnGroup(22, -76, 4); zm.spawnGroup(40, -77, 4, ['bruiser']); zm.spawnGroup(BUILDING.x - 6, BUILDING.z + 12, 3); zm.spawnGroup(SHED.x + 10, SHED.z + 8, 3); zm.spawnGroup(COMP.x, COMP.z + 4, 3); zm.spawnGroup(2, -60, 3);
  }

  // ---- objectives (HUD + minimap markers)
  objectives() {
    const G = this.game, s = this.state, haveKey = G.inv.count('tower_key') > 0;
    const main = [
      { text: 'Find the key to the radio compound', hint: haveKey || s.gateOpen ? '' : 'Try the old brick building to the north-east', done: haveKey || s.gateOpen, marker: s.gateOpen || haveKey ? null : { x: BUILDING.x, z: BUILDING.z, ring: 16 } },
      { text: 'Open the gate at the radio tower', hint: 'The tower is far to the north', done: s.gateOpen, marker: s.gateOpen ? null : { x: GATE.x, z: GATE.z } },
      { text: 'Use the radio', hint: '', done: s.radioUsed, marker: s.radioUsed ? null : { x: TERMINAL.x, z: TERMINAL.z } },
    ];
    const side = [];
    if (s.survivorSeen || s.freed) side.push({ text: 'Free the trapped survivor', hint: s.freed ? '' : this.hasAxe() ? 'Chop through the barricade' : 'You need an axe - search cars and crates', done: s.freed, marker: s.freed ? null : { x: SHED.x + 3, z: SHED.z, color: '#7fd1ff' } });
    return { title: 'Map 1 - The Radio Tower', main, side };
  }
  update(dt) {
    if (!this.state) return; const G = this.game, s = this.state, P = G.player, time = G.time;
    if (this.beacon) this.beacon.visible = Math.floor(time * 1.1) % 2 === 0;
    if (this.screenMat) this.screenMat.color.setHex(Math.floor(time * 3) % 7 === 0 ? 0x2bbf6a : 0x55ff99);
    if (this.gatePivot && s.gateOpen) { this.gatePivot.rotation.y += (-1.35 - this.gatePivot.rotation.y) * Math.min(1, dt * 2.2); }
    for (const p of this.planks || []) if (p.fall) { p.fall += dt; p.m.position.y = Math.max(0.1, p.m.position.y - dt * dt * 30 * p.fall); p.m.rotation.z += dt * 2.5 * (p.y % 2 ? 1 : -1); p.m.position.x += dt * 1.2; }
    // survivor
    const n = this.npc, d = Math.hypot(P.pos.x - SHED.x, P.pos.z - SHED.z);
    if (n && this.npcState === 'trapped') {
      if (!s.survivorSeen && d < 24) { s.survivorSeen = true; G.hud.toast('Someone is shouting for help to the west...', 3.2); G.sound.play('alert', SHED.x, SHED.z, 1); }
      if (!s.sentHelp && d < 9) { s.sentHelp = true; G.hud.toast('Survivor: "Please! I\'m boarded in! I need something heavy to break through - an axe!"', 4.5); }
    }
    if (n) {
      this.npcT += dt; n.setLocomotion(this.npcState === 'leaving' ? 1.9 : 0, 1); n.update(dt); const fx = n.fx; fx.clear();
      if (this.npcState === 'trapped') { const k = Math.sin(time * 3.3) * 0.15; fx.add('LeftArm', -1.9 + k, 0, 0); fx.add('RightArm', -1.9 - k, 0, 0); fx.add('LeftForeArm', -0.5, 0, 0); fx.add('RightForeArm', -0.5, 0, 0); fx.add('Head', 0.1, Math.sin(time * 1.7) * 0.4, 0); }
      else if (this.npcState === 'thanks') { fx.add('LeftArm', -0.3, 0, 0); fx.add('RightArm', -1.2, 0, 0.3); if (this.npcT > 2.4) { this.npcState = 'leaving'; this.npcT = 0; } }
      fx.apply();
      if (this.npcState === 'leaving') { const tx = SHED.x + 14, tz = SHED.z + 22, a = Math.atan2(tx - this.npcGroup.position.x, tz - this.npcGroup.position.z); let da = a - this.npcGroup.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); this.npcGroup.rotation.y += da * Math.min(1, dt * 4); this.npcGroup.position.x += Math.sin(this.npcGroup.rotation.y) * 1.9 * dt; this.npcGroup.position.z += Math.cos(this.npcGroup.rotation.y) * 1.9 * dt; if (this.npcT > 9) { this.npcGroup.visible = false; this.npcState = 'gone'; } }
    }
  }
}
