import { WEAPONS, CONSUMABLES } from '../items/Items.js';
// Minimal HUD for checkpoint 2: health, stamina, hurt flash, kill count, death screen. The full HUD comes in checkpoint 6.
export class HUD {
  constructor() {
    const css = document.createElement('style');
    css.textContent = `
      #hud{position:fixed;inset:0;pointer-events:none;z-index:3;font-family:system-ui,Segoe UI,sans-serif;color:#e6e1d4}
      #hud .bars{position:absolute;left:18px;bottom:18px;width:260px}
      #hud .lbl{font-size:11px;letter-spacing:.2em;text-transform:uppercase;opacity:.75;margin:0 0 3px;text-shadow:0 1px 2px #000}
      #hud .bar{height:12px;background:rgba(10,10,10,.65);border:1px solid rgba(220,210,190,.35);margin-bottom:8px;position:relative}
      #hud .bar i{display:block;height:100%;width:100%;background:linear-gradient(#a8302a,#6e1612);transition:width .12s}
      #hud .bar.st{height:5px}#hud .bar.st i{background:#c9bd8e}
      #hud .kills{position:absolute;right:18px;top:12px;font-size:13px;letter-spacing:.15em;text-shadow:0 1px 2px #000;text-align:right;opacity:.9}
      #hud .flash{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(120,0,0,0) 40%,rgba(150,10,10,.65));opacity:0;transition:opacity .35s}
      #hud .low{position:absolute;inset:0;box-shadow:inset 0 0 160px rgba(120,0,0,.55);opacity:0;transition:opacity .5s}
      #hud .slots{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);display:flex;gap:6px}
      #hud .slot{width:92px;height:46px;background:rgba(10,10,10,.62);border:1px solid rgba(220,210,190,.28);padding:4px 6px;box-sizing:border-box;font-size:11px;position:relative;opacity:.7}
      #hud .slot.sel{border-color:#e8d9a0;opacity:1;background:rgba(40,36,24,.78)}
      #hud .slot.lock{opacity:.25}
      #hud .slot b{position:absolute;right:5px;top:3px;font-size:10px;opacity:.6}
      #hud .slot .nm{display:block;margin-top:5px;letter-spacing:.04em;text-shadow:0 1px 2px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #hud .slot .du{position:absolute;left:6px;right:6px;bottom:5px;height:4px;background:rgba(255,255,255,.12)}
      #hud .slot .du i{display:block;height:100%;background:#c9bd8e}#hud .slot .du i.lo{background:#c24a3a}
      #hud .counts{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);font-size:12px;letter-spacing:.08em;text-shadow:0 1px 2px #000;white-space:nowrap;opacity:.9}
      #hud .counts span{margin:0 8px}
      #hud .toasts{position:absolute;left:50%;top:70px;transform:translateX(-50%);text-align:center}
      #hud .toast{font-size:14px;letter-spacing:.06em;text-shadow:0 1px 3px #000;margin-bottom:5px;padding:4px 12px;background:rgba(10,10,10,.5);transition:opacity .4s}
      #hud .prompt{position:absolute;left:50%;bottom:130px;transform:translateX(-50%);font-size:15px;letter-spacing:.05em;text-shadow:0 1px 3px #000;padding:6px 14px;background:rgba(10,10,10,.6);border:1px solid rgba(232,217,160,.5);display:none}
      #hud .prompt kbd{background:#e8d9a0;color:#1a1a1a;padding:1px 6px;margin-right:8px;font:11px system-ui;letter-spacing:.1em}
      #hud .sbar{position:absolute;left:50%;bottom:180px;transform:translateX(-50%);width:200px;height:8px;background:rgba(10,10,10,.7);border:1px solid rgba(232,217,160,.6);display:none}
      #hud .sbar i{display:block;height:100%;width:0;background:#e8d9a0}
      #hud .obj{position:absolute;left:14px;top:50px;width:290px;font-size:13px;text-shadow:0 1px 3px #000;background:rgba(10,10,10,.5);padding:8px 10px;border-left:3px solid #b8a56a}
      #hud .obj h4{margin:0 0 6px;font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:#b8a56a;font-weight:600}
      #hud .obj .o{margin:3px 0}#hud .obj .o.done{opacity:.45;text-decoration:line-through}#hud .obj .o.act{font-weight:600}
      #hud .obj .o small{display:block;font-weight:400;opacity:.65;font-size:11px;margin-left:16px}
      #hud .obj .sd{margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.12)}#hud .obj .sd h4{color:#7fd1ff}
      #death{position:fixed;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(30,0,0,.72);color:#e8dcd0;cursor:pointer;text-align:center}
      #death h2{font-size:54px;letter-spacing:.3em;margin:0 0 10px;color:#b83a30;text-transform:uppercase}
      #death p{opacity:.8;letter-spacing:.15em}`;
    document.head.appendChild(css);
    this.root = document.createElement('div'); this.root.id = 'hud';
    this.root.innerHTML = `<div class="low"></div><div class="flash"></div><div class="kills"></div>
      <div class="obj"></div><div class="toasts"></div><div class="prompt"></div><div class="sbar"><i></i></div><div class="slots"></div><div class="counts"></div>
      <div class="bars"><div class="lbl">Health <span class="hv"></span></div><div class="bar"><i class="hp"></i></div><div class="bar st"><i class="sp"></i></div></div>`;
    document.body.appendChild(this.root);
    this.hp = this.root.querySelector('.hp'); this.sp = this.root.querySelector('.sp'); this.flash = this.root.querySelector('.flash'); this.low = this.root.querySelector('.low'); this.kills = this.root.querySelector('.kills'); this.hv = this.root.querySelector('.hv');
    this.objEl = this.root.querySelector('.obj'); this.lastObj = ''; this.slotsEl = this.root.querySelector('.slots'); this.counts = this.root.querySelector('.counts'); this.toasts = this.root.querySelector('.toasts'); this.promptEl = this.root.querySelector('.prompt'); this.sbar = this.root.querySelector('.sbar'); this.sbarI = this.sbar.querySelector('i'); this.lastPrompt = null;
    this.death = document.createElement('div'); this.death.id = 'death'; this.death.innerHTML = '<h2>You died</h2><p>Click to try again</p>'; document.body.appendChild(this.death);
  }
  update(player, kills) {
    const f = player.hp / player.maxHp; this.hp.style.width = (f * 100) + '%'; this.sp.style.width = (player.stamina * 100) + '%'; this.hv.textContent = Math.ceil(player.hp);
    this.low.style.opacity = f < 0.4 && player.alive ? String((0.4 - f) / 0.4) : '0'; this.kills.textContent = `Kills ${kills}`;
  }
  toast(text, secs = 2) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; this.toasts.appendChild(d); while (this.toasts.children.length > 4) this.toasts.firstChild.remove(); setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 450); }, secs * 1000); }
  setPrompt(t) { if (t === this.lastPrompt) return; this.lastPrompt = t; if (!t) { this.promptEl.style.display = 'none'; return; } this.promptEl.style.display = 'block'; this.promptEl.innerHTML = `<kbd>RIGHT CLICK / E</kbd>${t}`; }
  setSearch(p) { if (p === null) { this.sbar.style.display = 'none'; return; } this.sbar.style.display = 'block'; this.sbarI.style.width = Math.min(100, p * 100) + '%'; }
  renderInv(inv) {
    let h = ''; for (let i = 0; i < 6; i++) { const lock = i >= inv.slots, w = inv.weapons[i], d = w ? WEAPONS[w.id] : null; const pct = w && w.dur !== Infinity ? Math.max(0, w.dur / d.dur) : 1;
      h += `<div class="slot${i === inv.sel ? ' sel' : ''}${lock ? ' lock' : ''}"><b>${i + 1}</b><span class="nm">${lock ? 'Backpack' : w ? d.name : '-'}</span>${w && w.dur !== Infinity ? `<div class="du"><i class="${pct < 0.3 ? 'lo' : ''}" style="width:${pct * 100}%"></i></div>` : ''}${w && w.id === 'pistol' ? `<div class="du"><i style="width:${Math.min(1, inv.count('ammo'))*100}%"></i></div>` : ''}</div>`; }
    this.slotsEl.innerHTML = h;
    const c = (k, label) => (inv.count(k) ? `<span>${label} ${inv.count(k)}</span>` : ''); this.counts.innerHTML = `<span>Rocks ${inv.count('rocks')}</span>` + c('grenade', 'Grenades') + c('medkit', 'Medkits') + c('bandage', 'Bandages') + c('nails', 'Nails') + (inv.weapons.some((w) => w?.id === 'pistol') ? `<span>Rounds ${inv.count('ammo')}</span>` : '');
  }
  setObjectives(o) {
    const row = (t, first) => `<div class="o${t.done ? ' done' : first ? ' act' : ''}">${t.done ? '[x]' : '[ ]'} ${t.text}${!t.done && t.hint && first ? `<small>${t.hint}</small>` : ''}</div>`;
    let firstUndone = o.main.findIndex((t) => !t.done), html = `<h4>${o.title}</h4>` + o.main.map((t, i) => row(t, i === firstUndone)).join('');
    if (o.side.length) html += `<div class="sd"><h4>Side mission</h4>${o.side.map((t) => row(t, !t.done)).join('')}</div>`;
    if (html !== this.lastObj) { this.lastObj = html; this.objEl.innerHTML = html; }
  }
  hurt() { this.flash.style.transition = 'none'; this.flash.style.opacity = '1'; requestAnimationFrame(() => requestAnimationFrame(() => { this.flash.style.transition = 'opacity .5s'; this.flash.style.opacity = '0'; })); }
  showDeath(show, onClick) { this.death.style.display = show ? 'flex' : 'none'; if (show) this.death.onclick = onClick; }
}
