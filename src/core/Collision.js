// Shared circle-vs-world collision used by player and zombies.
// World colliders are {x,z,r} circles or {x,z,hx,hz,rot} oriented boxes (rot = three.js rotation.y).
export function resolveCircle(pos, radius, colliders) {
  let hit = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.r !== undefined) {
      const dx = pos.x - c.x, dz = pos.z - c.z, min = c.r + radius, d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-10) { const d = Math.sqrt(d2); pos.x = c.x + dx / d * min; pos.z = c.z + dz / d * min; hit = true; }
    } else {
      const rot = c.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot), dx = pos.x - c.x, dz = pos.z - c.z;
      // quick reject by bounding radius
      const br = Math.hypot(c.hx, c.hz) + radius; if (dx * dx + dz * dz > br * br) continue;
      const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      const ox = c.hx + radius - Math.abs(lx), oz = c.hz + radius - Math.abs(lz);
      if (ox > 0 && oz > 0) {
        let nx = lx, nz = lz;
        if (ox < oz) nx = Math.sign(lx || 1) * (c.hx + radius); else nz = Math.sign(lz || 1) * (c.hz + radius);
        pos.x = c.x + nx * cs + nz * sn; pos.z = c.z - nx * sn + nz * cs; hit = true;
      }
    }
  }
  return hit;
}

// Is the ground point inside any collider (with margin)? Used for spawning.
export function insideAny(x, z, margin, colliders) {
  const p = { x, z };
  const q = { x, z }; resolveCircle(q, margin, colliders);
  return Math.abs(q.x - p.x) > 1e-6 || Math.abs(q.z - p.z) > 1e-6;
}

// 2D line of sight between two points against colliders (sampled; cheap and good enough for gameplay)
export function lineOfSight(ax, az, bx, bz, colliders, height = 1) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), steps = Math.ceil(len / 0.8);
  const p = { x: 0, z: 0 };
  for (let i = 1; i < steps; i++) {
    const t = i / steps; p.x = ax + dx * t; p.z = az + dz * t;
    for (let k = 0; k < colliders.length; k++) {
      const c = colliders[k]; if (c.low) continue; // low props (tyres, rubble) do not block sight
      if (c.r !== undefined) { if (Math.hypot(p.x - c.x, p.z - c.z) < c.r * .9) return false; }
      else { const rot = c.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot), ex = p.x - c.x, ez = p.z - c.z; const lx = ex * cs - ez * sn, lz = ex * sn + ez * cs; if (Math.abs(lx) < c.hx * .95 && Math.abs(lz) < c.hz * .95) return false; }
    }
  }
  return true;
}
