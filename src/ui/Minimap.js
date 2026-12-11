// Rotating minimap: "up" is the direction the camera looks. Shows roads, buildings, zombies that are nearby,
// and objective markers (clamped to the edge as arrows when off-map).
export class Minimap {
  constructor() {
    const css = document.createElement('style');
    css.textContent = `#minimap{position:fixed;right:14px;top:40px;width:168px;height:168px;border-radius:50%;border:2px solid rgba(220,210,190,.45);background:#16191a;z-index:3;box-shadow:0 0 14px rgba(0,0,0,.6);overflow:hidden;pointer-events:none}
      #minimap canvas{width:100%;height:100%;display:block}`;
    document.head.appendChild(css);
    this.el = document.createElement('div'); this.el.id = 'minimap'; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 336; this.el.appendChild(this.cv); document.body.appendChild(this.el);
    this.ctx = this.cv.getContext('2d'); this.range = 46; this.acc = 0;
  }
  update(dt, world, player, rig, zombies, markers, extra = []) {
    this.acc += dt; if (this.acc < 0.05) return; this.acc = 0;
    const c = this.ctx, S = 336, h = S / 2, k = h / this.range, f = rig.forward, r = rig.right;
    const px = player.pos.x, pz = player.pos.z;
    const tr = (x, z) => { const dx = x - px, dz = z - pz; return [h + (dx * r.x + dz * r.z) * k, h - (dx * f.x + dz * f.z) * k]; };
    c.fillStyle = '#1b2118'; c.fillRect(0, 0, S, S);
    c.save(); c.beginPath(); c.arc(h, h, h, 0, 6.283); c.clip();
    for (const ft of world.mapFeatures) {
      if (ft.type === 'road') { c.strokeStyle = '#3c3f41'; c.lineWidth = ft.w * k; const dx = Math.sin(ft.rot), dz = Math.cos(ft.rot), a = tr(ft.x - dx * ft.l / 2, ft.z - dz * ft.l / 2), b = tr(ft.x + dx * ft.l / 2, ft.z + dz * ft.l / 2); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    }
    for (const ft of world.mapFeatures) {
      if (ft.type === 'rect') { const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => tr(ft.x + sx * ft.w / 2, ft.z + sz * ft.d / 2)); c.fillStyle = ft.fill || '#6a5b50'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); if (ft.outline) { c.strokeStyle = ft.outline; c.lineWidth = 2; c.stroke(); } }
    }
    for (const z of zombies.list) { if (!z.alive) continue; const d = Math.hypot(z.pos.x - px, z.pos.z - pz); if (d > this.range * 0.95) continue; const [x, y] = tr(z.pos.x, z.pos.z); const hot = z.state === 'chase' || z.state === 'attack'; c.fillStyle = hot ? '#e0453a' : '#8f4a44'; c.beginPath(); c.arc(x, y, hot ? 5 : 4, 0, 6.283); c.fill(); }
    for (const m of markers) {
      let [x, y] = tr(m.x, m.z); const dx = x - h, dy = y - h, d = Math.hypot(dx, dy), lim = h - 16; c.fillStyle = m.color || '#f1d46a';
      if (d > lim) { const a = Math.atan2(dy, dx); x = h + Math.cos(a) * lim; y = h + Math.sin(a) * lim; c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(11, 0); c.lineTo(-7, -8); c.lineTo(-7, 8); c.closePath(); c.fill(); c.restore(); }
      else { c.save(); c.translate(x, y); c.rotate(0.785); c.fillRect(-6, -6, 12, 12); c.strokeStyle = '#000'; c.lineWidth = 1.5; c.strokeRect(-6, -6, 12, 12); c.restore(); if (m.ring) { c.strokeStyle = m.color || '#f1d46a'; c.globalAlpha = 0.4; c.lineWidth = 2; c.beginPath(); c.arc(x, y, m.ring * k, 0, 6.283); c.stroke(); c.globalAlpha = 1; } }
    }
    // player arrow (rotated by facing relative to camera)
    const rel = Math.atan2(Math.sin(player.yaw) * r.x + Math.cos(player.yaw) * r.z, Math.sin(player.yaw) * f.x + Math.cos(player.yaw) * f.z);
    c.save(); c.translate(h, h); c.rotate(rel); c.fillStyle = '#f3efe2'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.restore();
  }
}
