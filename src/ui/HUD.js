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
      #death{position:fixed;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(30,0,0,.72);color:#e8dcd0;cursor:pointer;text-align:center}
      #death h2{font-size:54px;letter-spacing:.3em;margin:0 0 10px;color:#b83a30;text-transform:uppercase}
      #death p{opacity:.8;letter-spacing:.15em}`;
    document.head.appendChild(css);
    this.root = document.createElement('div'); this.root.id = 'hud';
    this.root.innerHTML = `<div class="low"></div><div class="flash"></div><div class="kills"></div>
      <div class="bars"><div class="lbl">Health <span class="hv"></span></div><div class="bar"><i class="hp"></i></div><div class="bar st"><i class="sp"></i></div></div>`;
    document.body.appendChild(this.root);
    this.hp = this.root.querySelector('.hp'); this.sp = this.root.querySelector('.sp'); this.flash = this.root.querySelector('.flash'); this.low = this.root.querySelector('.low'); this.kills = this.root.querySelector('.kills'); this.hv = this.root.querySelector('.hv');
    this.death = document.createElement('div'); this.death.id = 'death'; this.death.innerHTML = '<h2>You died</h2><p>Click to try again</p>'; document.body.appendChild(this.death);
  }
  update(player, kills) {
    const f = player.hp / player.maxHp; this.hp.style.width = (f * 100) + '%'; this.sp.style.width = (player.stamina * 100) + '%'; this.hv.textContent = Math.ceil(player.hp);
    this.low.style.opacity = f < 0.4 && player.alive ? String((0.4 - f) / 0.4) : '0'; this.kills.textContent = `Kills ${kills}`;
  }
  hurt() { this.flash.style.transition = 'none'; this.flash.style.opacity = '1'; requestAnimationFrame(() => requestAnimationFrame(() => { this.flash.style.transition = 'opacity .5s'; this.flash.style.opacity = '0'; })); }
  showDeath(show, onClick) { this.death.style.display = show ? 'flex' : 'none'; if (show) this.death.onclick = onClick; }
}
