import { WEAPONS, CONSUMABLES, RECIPES } from '../items/Items.js';

// Tab / B / I opens this. The game pauses while it is open (Dead Rising style).
export class InventoryUI {
  constructor(game) {
    this.game = game; this.open = false;
    const css = document.createElement('style');
    css.textContent = `
      #inv{position:fixed;inset:0;z-index:7;display:none;align-items:center;justify-content:center;background:rgba(8,9,10,.62);font-family:system-ui,Segoe UI,sans-serif;color:#e6e1d4}
      #inv .panel{width:min(760px,94vw);max-height:90vh;overflow:auto;background:rgba(22,23,24,.96);border:1px solid rgba(220,210,190,.3);padding:20px 24px}
      #inv h3{margin:0 0 10px;font-size:13px;letter-spacing:.25em;text-transform:uppercase;opacity:.75;font-weight:600}
      #inv .cols{display:grid;grid-template-columns:1fr 1fr;gap:26px}
      #inv .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;margin-bottom:5px;background:rgba(255,255,255,.05);border:1px solid transparent;font-size:14px}
      #inv .row.sel{border-color:#e8d9a0}#inv .row.off{opacity:.35}
      #inv .row small{opacity:.6;display:block;font-size:11px}
      #inv button{background:#2c2d2f;color:#e6e1d4;border:1px solid rgba(220,210,190,.4);padding:4px 10px;font-size:12px;letter-spacing:.08em;cursor:pointer}
      #inv button:hover:not(:disabled){background:#4a4638}#inv button:disabled{opacity:.3;cursor:default}
      #inv .bar{height:4px;background:rgba(255,255,255,.12);margin-top:4px;width:120px}#inv .bar i{display:block;height:100%;background:#c9bd8e}
      #inv .foot{margin-top:14px;font-size:12px;opacity:.6;letter-spacing:.06em}`;
    document.head.appendChild(css);
    this.el = document.createElement('div'); this.el.id = 'inv'; document.body.appendChild(this.el);
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.toggle(false); }); this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  toggle(force) {
    const on = force ?? !this.open; if (on === this.open) return; this.open = on; this.el.style.display = on ? 'flex' : 'none'; this.game.paused = on; if (on) this.render(); else this.game.canvas.focus();
  }
  render() {
    const g = this.game, inv = g.inv; let w = '';
    for (let i = 0; i < 6; i++) { const it = inv.weapons[i], lock = i >= inv.slots, d = it ? WEAPONS[it.id] : null, pct = it && it.dur !== Infinity ? it.dur / d.dur : 1;
      w += `<div class="row${i === inv.sel ? ' sel' : ''}${lock ? ' off' : ''}"><div>${i + 1}. ${lock ? 'Locked - find a backpack' : it ? d.name : '<span style="opacity:.5">Empty</span>'}${it && it.dur !== Infinity ? `<small>Durability ${Math.ceil(it.dur)} / ${d.dur}</small><div class="bar"><i style="width:${pct * 100}%"></i></div>` : ''}${it && it.id === 'pistol' ? `<small>${inv.count('ammo')} round(s)</small>` : ''}</div><div>${it ? `<button data-eq="${i}">Equip</button> <button data-dr="${i}">Drop</button>` : ''}</div></div>`; }
    let it = ''; const ids = Object.keys(inv.items).filter((k) => inv.items[k] > 0 && k !== 'ammo');
    it = ids.length ? ids.map((k) => `<div class="row"><div>${CONSUMABLES[k].name} <small>${CONSUMABLES[k].desc}</small></div><div>x${inv.items[k]} ${CONSUMABLES[k].heal ? `<button data-use="${k}">Use</button>` : ''}</div></div>`).join('') : '<div class="row off">Nothing</div>';
    const parts = ['gp_frame', 'gp_barrel', 'gp_grip'].filter((k) => inv.count(k)).length; const pistol = inv.weapons.some((x) => x?.id === 'pistol');
    const rec = RECIPES.map((r) => { const need = Object.entries(r.needs).map(([k, v]) => (k === 'weapon' ? WEAPONS[v].name : `${v} ${CONSUMABLES[k].name.toLowerCase()}`)).join(' + '); return `<div class="row${inv.canCraft(r) ? '' : ' off'}"><div>${r.name}<small>${need} - ${r.note}</small></div><div><button data-cr="${r.id}" ${inv.canCraft(r) ? '' : 'disabled'}>Craft</button></div></div>`; }).join('');
    this.el.innerHTML = `<div class="panel"><div class="cols"><div><h3>Weapons ${inv.hasPack ? '(backpack)' : ''}</h3>${w}</div><div><h3>Items</h3>${it}<h3 style="margin-top:16px">Crafting</h3>${rec}<div class="row${pistol ? ' off' : ''}"><div>Pistol<small>${pistol ? 'Assembled' : `Gun parts found: ${parts} / 3 - builds itself with one round`}</small></div></div></div></div><div class="foot">Tab / Esc to close - the game is paused while this is open</div></div>`;
    this.el.querySelectorAll('[data-eq]').forEach((b) => b.onclick = () => { inv.select(+b.dataset.eq); this.render(); });
    this.el.querySelectorAll('[data-dr]').forEach((b) => b.onclick = () => { const i = +b.dataset.dr, itm = inv.weapons[i]; if (!itm) return; inv.weapons[i] = null; inv.changed(); g.loot.drop({ w: itm.id, dur: itm.dur }, g.player.pos.x + Math.sin(g.player.yaw) * 1.2, g.player.pos.z + Math.cos(g.player.yaw) * 1.2); this.render(); });
    this.el.querySelectorAll('[data-use]').forEach((b) => b.onclick = () => { g.heal(b.dataset.use); this.render(); });
    this.el.querySelectorAll('[data-cr]').forEach((b) => b.onclick = () => { if (inv.craft(b.dataset.cr)) { g.hud.toast('Crafted ' + RECIPES.find((r) => r.id === b.dataset.cr).name, 2); g.sound.play('pickup'); } this.render(); });
  }
}
