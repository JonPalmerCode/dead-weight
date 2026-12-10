import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './Textures.js';

// Box geometry whose UVs are in world metres (tileSize metres per texture repeat)
export function boxGeo(w, h, d, tile = 2) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}
function std(color, rough = .9, metal = 0, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); }
function shadowed(m, cast = true, recv = true) { m.castShadow = cast; m.receiveShadow = recv; return m; }

export class PropFactory {
  constructor(T) {
    this.T = T;
    this.mats = {
      brick: std(0xb59a8c, .95, 0, { map: T.brick.map, normalMap: T.brick.normalMap }),
      concrete: std(0xa9a8a2, .95, 0, { map: T.concrete.map, normalMap: T.concrete.normalMap }),
      wood: std(0xb8a58a, .9, 0, { map: T.wood.map, normalMap: T.wood.normalMap }),
      metal: std(0x777b7b, .6, .7, { map: T.rust.map }),
      rustBarrel: std(0x7e5a3e, .7, .6, { map: T.rust.map }),
      blueBarrel: std(0x3d5668, .6, .6, { map: T.rust.map }),
      rubber: std(0x1d1d1e, .95),
      glass: new THREE.MeshStandardMaterial({ color: 0x20282c, roughness: .12, metalness: .1, transparent: true, opacity: .72 }),
      post: std(0x7c786f, .8, .5, { map: T.rust.map }),
      chain: new THREE.MeshStandardMaterial({ map: T.chain, transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .5, metalness: .7, color: 0xb9bdbb }),
      cloth: std(0x5c5f50, 1),
    };
  }
  mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = shadowed(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; }

  // ---- abandoned car: extruded side profile + cabin glass + wheels
  car(color = 0x6a7480, opts = {}) {
    const g = new THREE.Group(), L = opts.len || 4.3, W = 1.8, rnd = opts.rnd || Math.random;
    const s = new THREE.Shape(), hl = L / 2;
    s.moveTo(-hl, .38); s.lineTo(-hl, .85); s.lineTo(-hl * .62, .95); s.lineTo(-hl * .38, 1.42); s.lineTo(hl * .22, 1.45); s.lineTo(hl * .52, .98); s.lineTo(hl, .88); s.lineTo(hl, .38); s.lineTo(-hl, .38);
    const body = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 });
    body.translate(0, 0, -W / 2);
    const paint = new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .35, map: this.T.rust.map, roughnessMap: this.T.rust.map });
    const bm = this.mesh(body, paint, g); bm.position.y = .0;
    // glass band
    const gs = new THREE.Shape(); gs.moveTo(-hl * .6, .98); gs.lineTo(-hl * .36, 1.38); gs.lineTo(hl * .2, 1.4); gs.lineTo(hl * .48, 1.0); gs.lineTo(-hl * .6, .98);
    const gl = new THREE.ExtrudeGeometry(gs, { depth: W + .02, bevelEnabled: false }); gl.translate(0, 0, -W / 2 - .01);
    const gm = this.mesh(gl, this.mats.glass, g); gm.castShadow = false; gm.scale.set(1, 1, 1);
    // under-carriage + wheels
    this.mesh(boxGeo(L * .9, .2, W * .9), this.mats.rubber, g, 0, .32, 0);
    const wg = new THREE.CylinderGeometry(.36, .36, .26, 14); wg.rotateX(Math.PI / 2);
    const flat = opts.flat ?? rnd() < .4;
    for (const [x, z] of [[-hl * .62, 1], [hl * .62, 1], [-hl * .62, -1], [hl * .62, -1]]) {
      const w = this.mesh(wg, this.mats.rubber, g, x, flat && x > 0 && z > 0 ? .28 : .36, z * (W / 2 - .02));
    }
    g.userData.size = { hx: L / 2, hz: W / 2 };
    return g;
  }

  barrel(kind = 'rust') {
    const geo = new THREE.CylinderGeometry(.3, .3, .9, 14);
    const m = shadowed(new THREE.Mesh(geo, kind === 'rust' ? this.mats.rustBarrel : this.mats.blueBarrel)); m.position.y = .45; const g = new THREE.Group(); g.add(m);
    const ring = new THREE.TorusGeometry(.3, .02, 6, 16); ring.rotateX(Math.PI / 2);
    for (const y of [.25, .65]) this.mesh(ring, this.mats.metal, g, 0, y, 0);
    g.userData.size = { r: .32 }; return g;
  }
  crate(s = 0.9) { const g = new THREE.Group(); this.mesh(boxGeo(s, s, s, 1), this.mats.wood, g, 0, s / 2, 0); g.userData.size = { hx: s / 2, hz: s / 2 }; return g; }
  tyre() { const g = new THREE.Group(); const m = this.mesh(new THREE.TorusGeometry(.3, .12, 8, 16), this.mats.rubber, g, 0, .14, 0); m.rotation.x = Math.PI / 2; return g; }
  barrier(len = 2.4) {
    const g = new THREE.Group(); const s = new THREE.Shape();
    s.moveTo(-.4, 0); s.lineTo(.4, 0); s.lineTo(.22, .8); s.lineTo(.12, 1.0); s.lineTo(-.12, 1.0); s.lineTo(-.22, .8); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .5, uv.getY(i) * .5);
    this.mesh(geo, this.mats.concrete, g); g.userData.size = { hx: .4, hz: len / 2 }; return g;
  }
  // fence run; `broken` collapses some sections
  fence(len = 8, rnd = Math.random, broken = false) {
    const g = new THREE.Group(), n = Math.max(2, Math.round(len / 2)), seg = len / n, h = 1.9;
    const pg = new THREE.CylinderGeometry(.045, .05, h, 6);
    for (let i = 0; i <= n; i++) { const p = this.mesh(pg, this.mats.post, g, -len / 2 + i * seg, h / 2, 0); if (broken && rnd() < .3) { p.rotation.z = (rnd() - .5) * .7; p.position.y *= .93; } }
    const top = this.mesh(new THREE.CylinderGeometry(.03, .03, len, 6), this.mats.post, g, 0, h - .04, 0); top.rotation.z = Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const down = broken && rnd() < .35, pg2 = new THREE.PlaneGeometry(seg, h - .12);
      const uv = pg2.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * seg * 1.6, uv.getY(k) * (h - .12) * 1.6);
      const p = this.mesh(pg2, this.mats.chain, g, -len / 2 + (i + .5) * seg, h / 2, 0); p.castShadow = false;
      if (down) { p.rotation.x = -1.35; p.position.set(-len / 2 + (i + .5) * seg, .22, .5); } 
    }
    g.userData.size = { hx: len / 2, hz: .25 }; return g;
  }
  rubble(rnd, n = 10, spread = 1.6) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const s = .15 + rnd() * .4, m = this.mesh(boxGeo(s * (1 + rnd()), s * .7, s * (1 + rnd() * .6), 1), rnd() < .5 ? this.mats.concrete : this.mats.brick, g, (rnd() - .5) * spread * 2, s * .3, (rnd() - .5) * spread * 2);
      m.rotation.set((rnd() - .5) * .6, rnd() * 6.28, (rnd() - .5) * .6);
    }
    return g;
  }
  // bus shelter / dumpster style big prop
  dumpster() {
    const g = new THREE.Group(); const mat = std(0x3f5a47, .6, .5, { map: this.T.rust.map });
    this.mesh(boxGeo(2.0, 1.2, 1.0, 1), mat, g, 0, .9, 0);
    const lid = this.mesh(boxGeo(2.05, .06, 1.05, 1), mat, g, 0, 1.52, -.05); lid.rotation.x = -.15;
    for (const x of [-.8, .8]) for (const z of [-.4, .4]) { const w = this.mesh(new THREE.CylinderGeometry(.08, .08, .08, 8), this.mats.rubber, g, x, .1, z); }
    g.userData.size = { hx: 1.0, hz: .5 }; return g;
  }
  // ---- instanced trees (single merged geometry, vertex colours)
  treeGeometry(rnd) {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(.18, .3, 3.2, 7); trunk.translate(0, 1.6, 0);
    this._color(trunk, 0x4a3d30); parts.push(trunk);
    for (let i = 0; i < 5; i++) {
      const r = 1.3 - i * .15 + rnd() * .3, c = new THREE.IcosahedronGeometry(r, 1);
      c.translate((rnd() - .5) * 1.2, 3.4 + i * .55 + rnd() * .3, (rnd() - .5) * 1.2);
      const pos = c.attributes.position; for (let k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) * (.9 + rnd() * .2), pos.getY(k) * (.8 + rnd() * .3), pos.getZ(k) * (.9 + rnd() * .2));
      this._color(c, new THREE.Color().setHSL(.25 + rnd() * .05, .22 + rnd() * .1, .2 + rnd() * .07)); parts.push(c);
    }
    const g = mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p)); g.computeVertexNormals(); return g;
  }
  _color(geo, col) { const c = new THREE.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  deadTreeGeometry(rnd) {
    const parts = [], trunk = new THREE.CylinderGeometry(.1, .24, 4, 6); trunk.translate(0, 2, 0); this._color(trunk, 0x45403a); parts.push(trunk);
    for (let i = 0; i < 4; i++) { const b = new THREE.CylinderGeometry(.03, .08, 1.5, 5); b.translate(0, .75, 0); b.rotateZ((rnd() > .5 ? 1 : -1) * (.7 + rnd() * .4)); b.rotateY(rnd() * 6.28); b.translate(0, 2.2 + i * .45, 0); this._color(b, 0x4a443c); parts.push(b); }
    return mergeGeometries(parts);
  }
  grassGeometry(rnd) {
    const parts = [];
    for (let b = 0; b < 5; b++) {
      const g = new THREE.BufferGeometry(), w = .05 + rnd() * .03, h = .35 + rnd() * .35, a = rnd() * 6.28, bend = (rnd() - .5) * .3;
      const dx = Math.cos(a), dz = Math.sin(a), ox = (rnd() - .5) * .3, oz = (rnd() - .5) * .3;
      const v = [ox - dx * w, 0, oz - dz * w, ox + dx * w, 0, oz + dz * w, ox + bend, h, oz + bend];
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const base = new THREE.Color(0x3f4a2c), tip = new THREE.Color(0x8a9061);
      g.setAttribute('color', new THREE.Float32BufferAttribute([base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b], 3));
      g.setIndex([0, 1, 2]); parts.push(g);
    }
    const m = mergeGeometries(parts); m.computeVertexNormals();
    const n = m.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); // up-facing normals blend with ground lighting
    return m;
  }
}
