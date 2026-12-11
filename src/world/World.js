import * as THREE from 'three';
import { createTextures, mulberry } from './Textures.js';
import { createSky } from './Sky.js';
import { PropFactory, boxGeo } from './Props.js';

const HORIZON = 0xaeb2b0;

export class World {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.colliders = [];           // {x,z,hx,hz,rot} boxes or {x,z,r} circles
    this.rnd = mulberry(2026); this.searchables = []; this.rubblePiles = []; this.mapFeatures = [];
    this.size = 120;
    const T = (this.T = createTextures(512));
    this.props = new PropFactory(T);
    this.scene.fog = new THREE.FogExp2(HORIZON, 0.017);
    this.scene.background = new THREE.Color(HORIZON);
    this.sky = createSky(); this.scene.add(this.sky);
    this.buildLighting(); this.buildGround(); this.buildRoads(); this.buildBuilding(); this.buildProps(); this.buildFoliage();
    // Image based lighting from the sky only (no sun disc)
    const pm = new THREE.PMREMGenerator(renderer.r); const envScene = new THREE.Scene(); envScene.add(createSky());
    this.scene.environment = pm.fromScene(envScene, 0.04).texture; this.scene.environmentIntensity = 0.9; pm.dispose();
  }

  buildLighting() {
    const hemi = new THREE.HemisphereLight(0xd0d4d6, 0x5d5c48, 1.0); this.scene.add(hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xece7da, 2.3));
    sun.position.set(-30, 48, 22); sun.castShadow = true;
    const s = sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0004; s.normalBias = 0.04; s.radius = 3;
    const e = 26; Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 140 });
    this.scene.add(sun); this.scene.add(sun.target);
  }
  // shadow frustum follows the player, snapped to texel grid to avoid shimmering
  followShadow(p) {
    const e = 26, texel = (e * 2) / this.sun.shadow.mapSize.x, snap = (v) => Math.round(v / texel) * texel;
    const tx = snap(p.x), tz = snap(p.z);
    this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx - 30, 48, tz + 22); this.sun.target.updateMatrixWorld();
  }

  buildGround() {
    const T = this.T, S = 400;
    T.grass.map.repeat.set(S / 4, S / 4); T.grass.normalMap.repeat.set(S / 4, S / 4);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ color: 0xc8cdb8, roughness: 1, map: T.grass.map, normalMap: T.grass.normalMap, normalScale: new THREE.Vector2(.9, .9) }));
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g); this.ground = g;
    // dirt patches
    const dm = new THREE.MeshStandardMaterial({ color: 0xcfc2ac, roughness: 1, map: T.dirt.map, normalMap: T.dirt.normalMap, transparent: true, alphaMap: T.splat, polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false });
    for (let i = 0; i < 26; i++) {
      const s = 4 + this.rnd() * 9, m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), dm); m.rotation.x = -Math.PI / 2; m.rotation.z = this.rnd() * 6.28;
      m.position.set((this.rnd() - .5) * 110, .015, (this.rnd() - .5) * 110); m.receiveShadow = true; this.scene.add(m);
    }
  }

  buildRoads() {
    const T = this.T, mats = (rx, ry) => { const m = T.asphalt.map.clone(), n = T.asphalt.normalMap.clone(); m.repeat.set(rx, ry); n.repeat.set(rx, ry); m.needsUpdate = n.needsUpdate = true; return new THREE.MeshStandardMaterial({ color: 0xbfc0c2, roughness: .92, map: m, normalMap: n, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); };
    const road = (x, z, w, l, rot = 0) => {
      this.mapFeatures.push({ type: 'road', x, z, w, l, rot });
      const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = rot; this.scene.add(grp);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mats(w / 4, l / 4)); m.rotation.x = -Math.PI / 2; m.position.y = .03; m.receiveShadow = true; grp.add(m);
      const lm = new THREE.MeshStandardMaterial({ color: 0xb9b36a, roughness: .9, transparent: true, opacity: .55, polygonOffset: true, polygonOffsetFactor: -4 });
      const dash = new THREE.PlaneGeometry(.14, 2.4); dash.rotateX(-Math.PI / 2);
      for (let d = -l / 2 + 2; d < l / 2 - 1; d += 5) { const ln = new THREE.Mesh(dash, lm); ln.position.set(0, .045, d); grp.add(ln); }
    };
    road(0, 0, 9, 220, 0);                    // north-south road (along Z)
    road(0, 0, 9, 220, Math.PI / 2);          // east-west road
    // sidewalks along the N-S road
    const sw = new THREE.MeshStandardMaterial({ color: 0xb4b2aa, roughness: .95, map: this.T.concrete.map, normalMap: this.T.concrete.normalMap });
    for (const sx of [-5.6, 5.6]) { const m = new THREE.Mesh(boxGeo(2.2, .16, 90, 2), sw); m.position.set(sx, .08, -52); m.receiveShadow = true; m.castShadow = true; this.scene.add(m); const m2 = m.clone(); m2.position.z = 52; this.scene.add(m2); }
  }

  addCollider(c) { this.colliders.push(c); return c; }
  removeCollider(c) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
  place(obj, x, z, rot = 0, collide = true) {
    obj.position.set(x, obj.position.y, z); obj.rotation.y = rot; this.scene.add(obj);
    const s = obj.userData.size;
    if (collide && s) this.addCollider(s.r ? { x, z, r: s.r } : { x, z, hx: s.hx, hz: s.hz, rot });
    return obj;
  }

  buildProps() {
    const P = this.props, r = this.rnd, colors = [0x6a7480, 0x7e7a68, 0x5c6a58, 0x8a6a5a, 0x4f5660, 0x8c8f91];
    // traffic jam on the N-S road
    const jam = [[-2.1, -12, .08], [2.0, -17, Math.PI - .1], [-2.0, -24, -.15], [1.9, -33, Math.PI + .12], [-1.6, -41, .5], [2.2, 14, Math.PI * .5 + .6], [-2.2, 20, .05], [1.8, 26, Math.PI - .05], [-.4, 34, 1.2]];
    jam.forEach(([x, z, rot], i) => { const c = P.car(colors[i % colors.length], { rnd: r }); this.place(c, x, z, rot + Math.PI / 2 * 0); c.rotation.y = rot + Math.PI / 2; this.colliders[this.colliders.length - 1].rot = c.rotation.y; this.searchables.push({ kind: 'car', obj: c, x, z }); });
    // parked cars off-road
    [[-14, -8, 0.3], [-17, 6, -.2], [15, 9, 1.8], [24, -14, .4]].forEach(([x, z, rot], i) => { const c = P.car(colors[(i + 2) % colors.length], { rnd: r }); this.place(c, x, z, rot); this.searchables.push({ kind: 'car', obj: c, x, z }); });
    // barriers (roadblock)
    for (let i = 0; i < 5; i++) this.place(P.barrier(), -3.6 + i * 1.8, -6, (i % 2 ? .08 : -.05) + Math.PI / 2 * 0);
    // fences
    [[-26, -22, 0, 12], [-26, -22, Math.PI / 2, 14], [28, 24, .1, 10], [30, 18, Math.PI / 2, 8], [-34, 20, 0, 14]].forEach(([x, z, rot, len], i) => this.place(P.fence(len, r, true), x, z, rot));
    // barrels, crates, tyres, dumpsters
    for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = 8 + r() * 45; const b = P.barrel(r() < .5 ? 'rust' : 'blue'); this.place(b, Math.cos(a) * d, Math.sin(a) * d, r() * 6); }
    for (let i = 0; i < 10; i++) { const a = r() * 6.28, d = 6 + r() * 45, cr = P.crate(.7 + r() * .5); this.place(cr, Math.cos(a) * d, Math.sin(a) * d, r() * 6); this.searchables.push({ kind: 'crate', obj: cr, x: Math.cos(a) * d, z: Math.sin(a) * d }); }
    for (let i = 0; i < 8; i++) { const a = r() * 6.28, d = 6 + r() * 45; this.place(P.tyre(), Math.cos(a) * d, Math.sin(a) * d, r() * 6, false); }
    [[12, -4.8, 0], [-12, 4.9, Math.PI]].forEach(([x, z, rot]) => { const d = P.dumpster(); this.place(d, x, z, rot); this.searchables.push({ kind: 'dumpster', obj: d, x, z }); });
    // rubble piles: places to scavenge rocks from (near the start, a few further out)
    [[-7, 12], [8, 13], [-16, 3], [14, 0], [-10, -12], [20, 20], [-24, 18], [6, -20]].forEach(([x, z]) => { const rb = P.rubble(r, 16, 0.9); rb.position.set(x, 0, z); this.scene.add(rb); this.rubblePiles.push({ x, z, obj: rb }); });
    for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = 5 + r() * 55; this.place(P.rubble(r, 8, 1.2), Math.cos(a) * d, Math.sin(a) * d, 0, false); }
    // road debris
    for (let i = 0; i < 20; i++) this.place(P.rubble(r, 3, .8), (r() - .5) * 7, (r() - .5) * 90, 0, false);
  }

  buildFoliage() {
    const r = this.rnd, P = this.props, cfg = this.renderer.cfg;
    this.trees = new THREE.InstancedMesh(P.treeGeometry(r), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true }), 140);
    this.deadTrees = new THREE.InstancedMesh(P.deadTreeGeometry(r), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 30);
    const m = new THREE.Object3D(); let ti = 0, di = 0;
    const clear = (x, z) => Math.abs(x) < 8 || Math.abs(z) < 8 || (x > -3 && x < 20 && z > -52 && z < -28) || (x > 10 && x < 52 && z < -76 && z > -118) || (x > -42 && x < -18 && z < -52 && z > -72);
    for (let tries = 0; tries < 900 && (ti < 140 || di < 30); tries++) {
      const x = (r() - .5) * 220, z = (r() - .5) * 220; if (clear(x, z) || Math.hypot(x, z) < 12) continue;
      m.position.set(x, 0, z); m.rotation.set(0, r() * 6.28, (r() - .5) * .08); const s = .8 + r() * .7; m.scale.set(s, s * (.9 + r() * .3), s); m.updateMatrix();
      if (r() < .18 && di < 30) this.deadTrees.setMatrixAt(di++, m.matrix); else if (ti < 140) this.trees.setMatrixAt(ti++, m.matrix); else continue;
      this.addCollider({ x, z, r: .35 * s });
    }
    this.trees.count = ti; this.deadTrees.count = di; this.trees.castShadow = this.deadTrees.castShadow = true; this.trees.receiveShadow = true;
    this.trees.frustumCulled = this.deadTrees.frustumCulled = false; this.scene.add(this.trees, this.deadTrees);
    // grass tufts
    const gmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    const N = 14000; this.grassMax = N;
    this.grass = new THREE.InstancedMesh(P.grassGeometry(r), gmat, N); this.grass.receiveShadow = true; this.grass.frustumCulled = false;
    let gi = 0;
    for (let tries = 0; tries < N * 2 && gi < N; tries++) {
      const x = (r() - .5) * 150, z = (r() - .5) * 150; if (Math.abs(x) < 5.2 || Math.abs(z) < 5.2) continue;
      m.position.set(x, 0, z); m.rotation.set(0, r() * 6.28, 0); const s = .7 + r() * .9; m.scale.set(s, s * (.7 + r() * .7), s); m.updateMatrix(); this.grass.setMatrixAt(gi++, m.matrix);
    }
    this.grass.count = Math.min(gi, cfg.grass); this.grassBuilt = gi; this.scene.add(this.grass);
  }
  applyQuality(cfg) { if (this.grass) this.grass.count = Math.min(this.grassBuilt, cfg.grass); }

  // ---- derelict building (hollow shell with doors/windows) the player can walk into
  buildBuilding() {
    const P = this.props, g = new THREE.Group(), cx = 14, cz = -42, W = 18, D = 12, H = 3.6, t = .4;
    g.position.set(cx, 0, cz); this.scene.add(g); this.mapFeatures.push({ type: 'rect', x: cx, z: cz, w: W, d: D }); this.buildingInfo = { cx, cz, W, D };
    const floor = new THREE.Mesh(boxGeo(W, .2, D, 2), P.mats.concrete); floor.position.y = .1; floor.receiveShadow = true; g.add(floor);
    const wall = (x, z, w, d, h = H, y = 0) => { const m = new THREE.Mesh(boxGeo(w, h, d, 2), P.mats.brick); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); this.addCollider({ x: cx + x, z: cz + z, hx: w / 2, hz: d / 2, rot: 0 }); return m; };
    // front (z = +D/2) with a 2.4m door gap at centre and two windows
    wall(-W / 2 + 3.3, D / 2, 6.6, t); wall(W / 2 - 3.3, D / 2, 6.6, t);
    const lint = new THREE.Mesh(boxGeo(2.6, H - 2.4, t, 2), P.mats.brick); lint.position.set(0, 2.4 + (H - 2.4) / 2, D / 2); lint.castShadow = true; g.add(lint);
    // back wall with a collapsed section
    wall(-W / 2 + 4, -D / 2, 8, t); wall(W / 2 - 2.5, -D / 2, 5, t); wall(W / 2 - 2.5 - 3, -D / 2, 1.2, t, 1.1);
    // side walls
    wall(-W / 2, 0, t, D, H); wall(W / 2, 0, t, D - 5, H); 
    // interior partition with doorway
    wall(-3, -1, t, 6.5, H - .4); wall(-3, 5, t, 2, H - .4);
    // roof slab covering the rear half, torn open at the front
    const roof = new THREE.Mesh(boxGeo(W + .6, .3, D / 2 + .3, 2), P.mats.concrete); roof.position.set(0, H + .15, -D / 4); roof.castShadow = roof.receiveShadow = true; g.add(roof);
    for (const x of [-6, 0, 6]) { const b = new THREE.Mesh(boxGeo(.4, .4, D, 2), P.mats.concrete); b.position.set(x, H - .2, 0); b.castShadow = true; g.add(b); }
    // interior clutter
    const inside = new THREE.Group(); g.add(inside);
    [[ -6.5, -3.5], [ 5, -3], [ 6.5, 2], [ -6.8, 3]].forEach(([x, z], i) => { const c = P.crate(.8 + (i % 2) * .3); c.position.set(x, 0, z); c.rotation.y = i; g.add(c); this.addCollider({ x: cx + x, z: cz + z, hx: .5, hz: .5, rot: 0 }); this.searchables.push({ kind: 'crate', obj: c, x: cx + x, z: cz + z, inside: true }); });
    // key cabinet on the back wall (holds the radio compound key)
    const cab = new THREE.Mesh(boxGeo(1.2, 1.9, .5, 1), P.mats.metal); cab.position.set(-W / 2 + 1.2, .95, -D / 2 + .5); cab.castShadow = cab.receiveShadow = true; g.add(cab); this.addCollider({ x: cx - W / 2 + 1.2, z: cz - D / 2 + .5, hx: .6, hz: .25, rot: 0 }); this.searchables.push({ kind: 'cabinet', obj: cab, x: cx - W / 2 + 1.2, z: cz - D / 2 + 1.3, inside: true, key: true });
    const rb = P.rubble(this.rnd, 14, 2); rb.position.set(W / 2 - 4, 0, -D / 2 + 1.2); g.add(rb);
    // a dim interior fill light so the inside isn't pitch black under the overcast IBL
    const li = new THREE.PointLight(0xffe6c0, 6, 14, 1.6); li.position.set(-5, 2.6, -1); g.add(li);
  }
}
