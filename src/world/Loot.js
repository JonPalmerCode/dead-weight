import * as THREE from 'three';
import { WEAPONS, CONSUMABLES } from '../items/Items.js';
import { buildWeaponMesh } from '../items/WeaponMeshes.js';
import { mulberry } from './Textures.js';

const NAMES = { car: 'Car', crate: 'Crate', dumpster: 'Dumpster', cabinet: 'Key cabinet' };
const ITEM_COLOR = { nails: 0xb9b9b9, rocks: 0x77736a, grenade: 0x4a5a3c, medkit: 0xc23a30, bandage: 0xe8e2d0, ammo: 0xd9b24a, gp_frame: 0x2f3236, gp_barrel: 0x2f3236, gp_grip: 0x2f3236, backpack: 0x5f6b45, tower_key: 0xd9b24a };

// Searchable containers (rich loot, some hidden), ground pickups, and rubble piles to collect rocks from.
export class Loot {
  constructor(game) {
    this.game = game; this.items = []; this.search = null; this.target = null; this.time = 0;
    this.glintMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.85, depthWrite: false });
    this.glintGeo = new THREE.OctahedronGeometry(0.12, 0); this.ringMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ringGeo = new THREE.RingGeometry(0.3, 0.42, 24).rotateX(-Math.PI / 2);
  }
  setup(world) {
    const r = mulberry(4242), S = world.searchables, scene = world.scene;
    const by = (k, inside) => S.filter((s) => s.kind === k && !!s.inside === !!inside), shuffle = (a) => a.map((v) => [r(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    const inCr = by('crate', true), cr = shuffle(by('crate', false)), cars = shuffle(S.filter((s) => s.kind === 'car')), dump = by('dumpster', false);
    const L = (...a) => a.map((x) => (typeof x === 'string' ? { id: x } : x));
    const plan = [
      [inCr[0], 'visible', L('backpack', { id: 'bandage', n: 2 })],
      [inCr[1], 'visible', L({ w: 'bat' }, { id: 'nails', n: 6 })],
      [inCr[2], 'visible', L({ id: 'bandage', n: 2 }, 'grenade')],
      [cr[0], 'visible', L('gp_barrel', { id: 'nails', n: 4 })],
      [cr[1], 'visible', L({ w: 'pipe' }, 'medkit')],
      [cr[2], 'visible', L('grenade', { id: 'bandage', n: 3 })],
      [cr[3], 'visible', L({ id: 'nails', n: 5 }, 'medkit')],
      [dump[0], 'hidden', L('gp_grip', { id: 'bandage', n: 2 })],
      [dump[1], 'hidden', L({ w: 'katana' }, 'grenade')],
      [cars[0], 'hidden', L('gp_frame', 'medkit')],
      [cars[1], 'hidden', L({ w: 'axe' }, { id: 'nails', n: 4 })],
      [cars[2], 'hidden', L({ id: 'bandage', n: 3 }, 'grenade')],
    ];
    const cab = S.find((x) => x.kind === 'cabinet'); if (cab) plan.push([cab, 'visible', L('tower_key', { id: 'bandage', n: 1 })]);
    for (const [s, vis, loot] of plan) { if (!s) continue; const o = { type: 'container', x: s.x, z: s.z, reach: s.kind === 'car' ? 3.2 : 2.5, label: NAMES[s.kind], obj: s.obj, hidden: vis === 'hidden', loot: loot.map((l) => ({ ...l })), searched: false, dur: s.kind === 'car' ? 2.2 : 1.6 }; this.items.push(o); if (!o.hidden) this.addGlint(o, scene); }
    for (const p of world.rubblePiles) this.items.push({ type: 'rubble', x: p.x, z: p.z, reach: 2.2, label: 'Rubble pile', obj: p.obj, uses: 3 });
    // loose items lying around near the start
    this.drop({ w: 'bat' }, -3.4, 14.5); this.drop({ id: 'nails', n: 3 }, 2.8, 13.2); this.drop({ id: 'bandage', n: 1 }, -9, 20);
  }
  addCustom(o) { o.type = 'custom'; o.reach = o.reach || 2.4; this.items.push(o); return o; }
  startAction(o, dur, opts = {}) { this.search = { o, t: 0, dur, px: this.game.player.pos.x, pz: this.game.player.pos.z, ...opts }; }
  clear() { for (const o of [...this.items]) this.remove(o); this.search = null; }
  addGlint(o, scene) { const g = new THREE.Mesh(this.glintGeo, this.glintMat); g.position.set(o.x, 2.1, o.z); scene.add(g); const ring = new THREE.Mesh(this.ringGeo, this.ringMat); ring.position.set(o.x, 0.07, o.z); ring.scale.setScalar(o.reach * 0.9); scene.add(ring); o.glint = g; o.ring = ring; }
  // ground pickup
  drop(item, x, z) {
    const scene = this.game.world.scene, g = new THREE.Group();
    if (item.w) { const m = buildWeaponMesh(item.w); m.rotation.z = Math.PI / 2; m.rotation.y = Math.random() * 6; m.position.y = 0.09; g.add(m); }
    else { const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.2), new THREE.MeshStandardMaterial({ color: ITEM_COLOR[item.id] || 0x999999, roughness: 0.7 })); m.position.y = 0.08; m.castShadow = true; m.rotation.y = Math.random() * 6; g.add(m); }
    const ring = new THREE.Mesh(this.ringGeo, this.ringMat); ring.position.y = 0.06; g.add(ring); g.position.set(x, 0, z); scene.add(g);
    const name = item.w ? WEAPONS[item.w].name : CONSUMABLES[item.id].name + (item.n > 1 ? ` x${item.n}` : '');
    const o = { type: 'pickup', x, z, reach: 1.8, label: name, obj: g, item }; this.items.push(o); return o;
  }
  remove(o) { o.obj?.removeFromParent(); if (o.type === 'pickup') o.obj.traverse((c) => { if (c.isMesh && c.material !== this.ringMat) c.material?.dispose?.(); }); o.glint?.removeFromParent(); o.ring?.removeFromParent(); this.items.splice(this.items.indexOf(o), 1); }
  find(player) {
    let best = null, bs = 1e9; const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    for (const o of this.items) {
      if (o.type === 'container' && o.searched) continue; if (o.type === 'rubble' && o.uses <= 0) continue; if (o.type === 'custom' && (o.disabled || (o.prompt && o.prompt(this.game) === null))) continue;
      const dx = o.x - player.pos.x, dz = o.z - player.pos.z, d = Math.hypot(dx, dz); if (d > o.reach + 0.3) continue;
      const facing = (dx * fx + dz * fz) / (d || 1), score = d - facing * 0.8; if (d > 1.2 && facing < -0.2) continue; if (score < bs) { bs = score; best = o; }
    }
    return best;
  }
  give(entry, near) {
    const g = this.game, inv = g.inv; let ok = false, name = '';
    if (entry.w) { name = WEAPONS[entry.w].name; ok = inv.addWeapon(entry.w, entry.dur); }
    else { name = CONSUMABLES[entry.id].name + ((entry.n || 1) > 1 ? ` x${entry.n}` : ''); ok = inv.add(entry.id, entry.n || 1); }
    if (!ok) { this.drop(entry, near.x + (Math.random() - 0.5), near.z + (Math.random() - 0.5)); g.hud.toast(`No room for ${name} - left on the ground`, 2.2); }
    else g.hud.toast(`Picked up ${name}`, 1.8);
    return ok;
  }
  update(dt, player, st) {
    const g = this.game, hud = g.hud; this.time += dt;
    for (const o of this.items) if (o.glint) { const d = Math.hypot(o.x - player.pos.x, o.z - player.pos.z); const vis = !o.searched && d < 16; o.glint.visible = o.ring.visible = vis; if (vis) { o.glint.position.y = 2.1 + Math.sin(this.time * 2 + o.x) * 0.1; o.glint.rotation.y = this.time * 1.5; } }
    if (!player.alive) { this.search = null; hud.setSearch(null); hud.setPrompt(null); return; }
    if (this.search) {
      const s = this.search, moved = Math.hypot(player.pos.x - s.px, player.pos.z - s.pz) > 0.9;
      if (moved || player.hurtT > 0 || st.was('primary')) { this.search = null; player.chopT = -1; hud.setSearch(null); hud.toast(s.name ? `${s.name} interrupted` : 'Search interrupted', 1.2); }
      else {
        s.t += dt; hud.setSearch(s.t / s.dur); s.onTick?.(s.t, dt); if (!s.onTick && Math.floor(s.t * 5) !== Math.floor((s.t - dt) * 5)) g.sound.play('search', s.o.x, s.o.z, 0.6);
        if (s.t >= s.dur && s.onDone) { this.search = null; hud.setSearch(null); s.onDone(); }
        else if (s.t >= s.dur) { const o = s.o; this.search = null; hud.setSearch(null); o.searched = true; o.glint?.removeFromParent(); o.ring?.removeFromParent(); g.sound.play('pickup'); if (!o.loot.length) hud.toast('Nothing here', 1.5); for (const e of o.loot) this.give(e, o); g.zombies.makeNoise(o.x, o.z, 5); }
      }
      return;
    }
    this.target = this.find(player);
    const tt = this.target; hud.setPrompt(tt ? (tt.type === 'custom' ? tt.prompt(g) : { container: `Search ${tt.label.toLowerCase()}`, pickup: `Pick up ${tt.label}`, rubble: 'Collect rocks' }[tt.type]) : null);
    if (this.target && st.was('interact')) {
      const o = this.target;
      if (o.type === 'pickup') { const ok = o.item.w ? g.inv.addWeapon(o.item.w, o.item.dur) : g.inv.add(o.item.id, o.item.n || 1); if (ok) { g.sound.play('pickup'); hud.toast(`Picked up ${o.label}`, 1.6); this.remove(o); } else hud.toast(o.item.w ? 'Hands full - drop something (Tab)' : 'Cannot carry any more', 1.8); }
      else if (o.type === 'rubble') { if (g.inv.add('rocks', 2)) { o.uses--; g.sound.play('pickup'); hud.toast('Collected rocks', 1.4); if (o.uses <= 0) o.obj.visible = false, o.obj.scale.setScalar(0.4), o.obj.visible = true; } else hud.toast('Carrying as many rocks as you can', 1.5); }
      else if (o.type === 'container') this.search = { o, t: 0, dur: o.dur, px: player.pos.x, pz: player.pos.z };
      else if (o.type === 'custom') o.act(g, player, this);
    }
  }
}
