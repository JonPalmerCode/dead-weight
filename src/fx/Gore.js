import * as THREE from 'three';

// Blood: ballistic droplet particles (one InstancedMesh) + pooled ground decals.
const MAX_P = 400, MAX_D = 160;

export class Gore {
  constructor(world) {
    this.scene = world.scene; this.splat = world.T.splat;
    const geo = new THREE.IcosahedronGeometry(0.035, 0), mat = new THREE.MeshStandardMaterial({ color: 0x6a0b0b, roughness: 0.35, metalness: 0 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_P); this.mesh.frustumCulled = false; this.mesh.count = 0; this.scene.add(this.mesh);
    this.p = Array.from({ length: MAX_P }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, s: 1 })); this.live = 0;
    this.dummy = new THREE.Object3D();
    const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
    this.decals = []; this.dIdx = 0;
    for (let i = 0; i < MAX_D; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0x4d0707, roughness: 0.25, metalness: 0, map: this.splat, alphaMap: this.splat, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, opacity: 0.9 });
      const d = new THREE.Mesh(dg, m); d.visible = false; d.receiveShadow = true; d.renderOrder = 1; this.scene.add(d); this.decals.push(d);
    }
  }
  // spray droplets from a point; dir = general direction (unit vector, xz), amount scales count
  burst(x, y, z, dx, dz, amount = 1, power = 1) {
    const n = Math.min(MAX_P, Math.floor(10 * amount));
    for (let i = 0; i < n; i++) {
      const p = this.p[this.live < MAX_P ? this.live++ : (Math.random() * MAX_P) | 0], a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 1.5, sp = (1.5 + Math.random() * 3.5) * power;
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 1 + Math.random() * 3 * power; p.life = 1.4; p.s = 0.5 + Math.random() * 1.2;
    }
  }
  decal(x, z, size = 1) {
    const d = this.decals[this.dIdx++ % MAX_D]; d.visible = true; const s = size * (0.6 + Math.random() * 0.8);
    d.position.set(x, 0.05 + (this.dIdx % 7) * 0.0015, z); d.rotation.y = Math.random() * 6.283; d.scale.set(s, 1, s * (0.7 + Math.random() * 0.6)); d.material.opacity = 0.75 + Math.random() * 0.2;
  }
  pool(x, z, size = 1.6) { this.decal(x, z, size); this.decal(x + (Math.random() - .5) * .6, z + (Math.random() - .5) * .6, size * 0.6); }
  update(dt) {
    let w = 0;
    for (let i = 0; i < this.live; i++) {
      const p = this.p[i]; p.life -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y <= 0.03) { if (Math.random() < 0.35) this.decal(p.x, p.z, 0.15 + Math.random() * 0.3); p.life = 0; }
      if (p.life > 0) { this.dummy.position.set(p.x, p.y, p.z); this.dummy.scale.setScalar(p.s); this.dummy.updateMatrix(); this.mesh.setMatrixAt(w, this.dummy.matrix); if (w !== i) { const q = this.p[w]; this.p[w] = p; this.p[i] = q; } w++; }
    }
    this.live = w; this.mesh.count = w; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
