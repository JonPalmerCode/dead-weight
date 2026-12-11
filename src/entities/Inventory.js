import { WEAPONS, CONSUMABLES, RECIPES } from '../items/Items.js';

// Weapon slots: 2 in your hands, +4 once you find the backpack. Stackable items are carried separately.
export class Inventory {
  constructor() { this.weapons = [{ id: 'stick', dur: WEAPONS.stick.dur }, null]; this.sel = 0; this.items = { rocks: 3 }; this.hasPack = false; this.listeners = []; }
  reset() { this.weapons = [{ id: 'stick', dur: WEAPONS.stick.dur }, null]; this.sel = 0; this.items = { rocks: 3 }; this.hasPack = false; this.changed(); }
  get slots() { return this.hasPack ? 6 : 2; }
  changed() { for (const f of this.listeners) f(); }
  get equipped() { return this.weapons[this.sel] || { id: 'fists', dur: Infinity }; }
  select(i) { if (i >= 0 && i < this.slots && i !== this.sel) { this.sel = i; this.changed(); return true; } return false; }
  cycle(d) { const n = this.slots; this.sel = (this.sel + d + n) % n; this.changed(); }
  addPack() { this.hasPack = true; while (this.weapons.length < 6) this.weapons.push(null); this.changed(); }
  addWeapon(id, dur) { const i = this.weapons.findIndex((w, k) => !w && k < this.slots); if (i < 0) return false; this.weapons[i] = { id, dur: dur ?? WEAPONS[id].dur }; if (this.equippedIsFists()) this.sel = i; this.changed(); return true; }
  equippedIsFists() { return !this.weapons[this.sel]; }
  count(id) { return this.items[id] || 0; }
  canAdd(id) { return this.count(id) < (CONSUMABLES[id]?.stack ?? 99); }
  add(id, n = 1) { if (id === 'backpack') { this.addPack(); return true; } const cap = CONSUMABLES[id].stack; const have = this.count(id); if (have >= cap) return false; this.items[id] = Math.min(cap, have + n); this.checkGun(); this.changed(); return true; }
  take(id, n = 1) { if (this.count(id) < n) return false; this.items[id] -= n; if (!this.items[id]) delete this.items[id]; this.changed(); return true; }
  // all three parts -> a pistol with exactly one round
  checkGun() {
    if (this.count('gp_frame') && this.count('gp_barrel') && this.count('gp_grip')) {
      if (this.weapons.some((w) => w?.id === 'pistol') || !this.weapons.some((w, k) => !w && k < this.slots)) return false;
      this.items.gp_frame = this.items.gp_barrel = this.items.gp_grip = 0; for (const k of ['gp_frame', 'gp_barrel', 'gp_grip']) delete this.items[k];
      this.addWeapon('pistol'); this.items.ammo = (this.items.ammo || 0) + 1; this.onBuilt?.('pistol'); return true;
    } return false;
  }
  damageEquipped(n = 1) { const w = this.weapons[this.sel]; if (!w || w.dur === Infinity) return false; w.dur -= n; if (w.dur <= 0) { const id = w.id; this.lastBroken = id; this.weapons[this.sel] = null; this.changed(); this.onBreak?.(id); return true; } this.changed(); return false; }
  dropSelected() { const w = this.weapons[this.sel]; if (!w) return null; this.weapons[this.sel] = null; this.changed(); return w; }
  canCraft(r) { const n = r.needs; if (n.weapon && !this.weapons.some((w, k) => w?.id === n.weapon && k < this.slots)) return false; for (const k in n) if (k !== 'weapon' && this.count(k) < n[k]) return false; return true; }
  craft(id) {
    const r = RECIPES.find((x) => x.id === id); if (!r || !this.canCraft(r)) return false;
    if (r.needs.weapon) { const i = this.weapons.findIndex((w, k) => w?.id === r.needs.weapon && k < this.slots); const dur = this.weapons[i].dur; this.weapons[i] = null; for (const k in r.needs) if (k !== 'weapon') this.take(k, r.needs[k]); if (r.makes.weapon) { this.weapons[i] = { id: r.makes.weapon, dur: Math.min(WEAPONS[r.makes.weapon].dur, dur) }; } }
    else { for (const k in r.needs) this.take(k, r.needs[k]); if (r.makes.item) this.add(r.makes.item, r.makes.n || 1); }
    this.changed(); return true;
  }
}
