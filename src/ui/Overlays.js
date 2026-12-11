// Full-screen story overlays: the radio transmission (typewriter) and the map-complete card.
export class Overlays {
  constructor(game) {
    this.game = game;
    const css = document.createElement('style');
    css.textContent = `
      #story{position:fixed;inset:0;z-index:8;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(5,6,7,.88);color:#dcd8cb;font-family:system-ui,Segoe UI,sans-serif;cursor:pointer;text-align:center;padding:30px}
      #story .tag{font-size:12px;letter-spacing:.4em;text-transform:uppercase;color:#b8a56a;margin-bottom:22px}
      #story .txt{max-width:640px;font-size:20px;line-height:1.65;min-height:220px;text-align:left;white-space:pre-wrap}
      #story .hint{margin-top:28px;font-size:12px;letter-spacing:.2em;opacity:.55;text-transform:uppercase}
      #story h2{font-size:46px;letter-spacing:.28em;margin:0 0 6px;text-transform:uppercase;font-weight:800}
      #story .stats{margin:22px 0;font-size:14px;letter-spacing:.1em;line-height:2;opacity:.85}
      #story button{background:#2c2d2f;color:#e6e1d4;border:1px solid rgba(220,210,190,.5);padding:10px 26px;margin:6px;font-size:13px;letter-spacing:.18em;text-transform:uppercase;cursor:pointer}
      #story button:hover{background:#4a4638}`;
    document.head.appendChild(css);
    this.el = document.createElement('div'); this.el.id = 'story'; document.body.appendChild(this.el); this.timer = null; this.open = false;
  }
  show(on) { this.open = on; this.el.style.display = on ? 'flex' : 'none'; this.game.paused = on || this.game.invUI?.open; if (!on) this.game.canvas.focus(); }
  transmission(tag, text, onDone) {
    this.show(true); this.el.innerHTML = `<div class="tag">${tag}</div><div class="txt"></div><div class="hint">Click to continue</div>`;
    const t = this.el.querySelector('.txt'); let i = 0, done = false; clearInterval(this.timer);
    this.timer = setInterval(() => { i += 2; t.textContent = text.slice(0, i); if (i >= text.length) { done = true; clearInterval(this.timer); } }, 22);
    this.el.onclick = () => { if (!done) { i = text.length; t.textContent = text; done = true; clearInterval(this.timer); return; } this.el.onclick = null; onDone?.(); };
  }
  complete({ title, sub, stats, buttons }) {
    this.show(true); clearInterval(this.timer);
    this.el.innerHTML = `<div class="tag">${sub}</div><h2>${title}</h2><div class="stats">${stats.map((s) => `<div>${s}</div>`).join('')}</div><div class="btns"></div>`;
    this.el.onclick = null; const b = this.el.querySelector('.btns');
    for (const [label, fn, disabled] of buttons) { const el = document.createElement('button'); el.textContent = label; if (disabled) { el.disabled = true; el.style.opacity = '.4'; el.style.cursor = 'default'; } el.onclick = (e) => { e.stopPropagation(); fn(); }; b.appendChild(el); }
  }
}
