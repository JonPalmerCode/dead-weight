import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BodyFX } from './BodyFX.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const cache = new Map();
export function loadGLB(url, onProgress) {
  if (!cache.has(url)) cache.set(url, new Promise((res, rej) => new GLTFLoader().load(url, res, (e) => onProgress?.(e), rej)));
  return cache.get(url);
}

// Wraps a skinned glTF (or a procedural fallback) behind one API: setLocomotion(speed) / play(name)
export class CharacterModel {
  constructor(root, clips, height) { this.root = root; this.height = height; this.mixer = clips ? new THREE.AnimationMixer(root) : null; this.actions = {}; this.fallback = !clips; this.t = 0; this.reverse = false; this.speed = 0;
    if (clips) for (const c of clips) { const a = this.mixer.clipAction(c); this.actions[c.name] = a; }
    this.fx = null;
    if (this.actions.Idle) { for (const n of ['Idle', 'Walk', 'Run']) { const a = this.actions[n]; if (a) { a.play(); a.setEffectiveWeight(n === 'Idle' ? 1 : 0); } } }
  }
  static async create(url, targetHeight = 1.8, tint, matFn) {
    try { return CharacterModel.fromGLTF(await loadGLB(url), targetHeight, tint, matFn); }
    catch (e) { console.warn('Model load failed, using procedural humanoid', e); return CharacterModel.procedural(targetHeight); }
  }
  // Synchronous clone from an already-loaded glTF (used to spawn many zombies cheaply)
  static fromGLTF(gltf, targetHeight = 1.8, tint, matFn) {
    const root = SkeletonUtils.clone(gltf.scene);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; if (matFn) { o.material = matFn(o); return; } if (tint && o.material && !o.name.includes('visor')) { o.material = o.material.clone(); o.material.color.multiply(tint); } if (o.material) { o.material.roughness = Math.max(o.material.roughness ?? .8, .75); o.material.metalness = Math.min(o.material.metalness ?? 0, .1); } } });
    // Soldier.glb is authored in metres (bone armature carries the 0.01 unit scale), so it is already ~1.8 m tall.
    // The glTF soldier natively faces -Z; game logic treats +Z as 'forward' at yaw 0 (yaw = atan2(dx, dz)), so turn the mesh half a revolution.
    root.rotation.y = Math.PI;
    const holder = new THREE.Group(); holder.add(root);
    const m = new CharacterModel(holder, gltf.animations.filter((c) => c.name !== 'TPose'), targetHeight);
    m.fx = new BodyFX(root); m.skel = root; return m;
  }
  // Procedural placeholder with proper proportions and a simple walk cycle
  static procedural(h = 1.8) {
    const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0xb59880, roughness: .85 }), cloth = new THREE.MeshStandardMaterial({ color: 0x4d5648, roughness: 1 }), pants = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 1 });
    const mk = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const torso = mk(new THREE.CapsuleGeometry(.2, .45, 4, 10), cloth, 0, h * .66, 0); torso.scale.set(1.15, 1, .7);
    mk(new THREE.SphereGeometry(.12, 14, 12), skin, 0, h * .88, 0);
    const limb = (mat, x, y, len, r) => { const pivot = new THREE.Group(); pivot.position.set(x, y, 0); g.add(pivot); const m = mk(new THREE.CapsuleGeometry(r, len, 4, 8), mat, 0, -len / 2 - r * .5, 0, pivot); return pivot; };
    const m = new CharacterModel(g, null, h); m.limbs = { lArm: limb(cloth, -.27, h * .78, .5, .06), rArm: limb(cloth, .27, h * .78, .5, .06), lLeg: limb(pants, -.1, h * .5, .7, .08), rLeg: limb(pants, .1, h * .5, .7, .08) };
    return m;
  }
  // speed in m/s; dir = +1 forward relative to facing, -1 backward
  setLocomotion(speed, dir = 1) { this.speed = speed; this.dir = dir; }
  update(dt) {
    if (this.fallback) {
      this.t += dt * (this.speed * 2.2); const a = Math.sin(this.t) * Math.min(.9, this.speed * .25) * (this.dir ?? 1), L = this.limbs;
      L.lLeg.rotation.x = a; L.rType = 0; L.rLeg.rotation.x = -a; L.lArm.rotation.x = -a * .8; L.rArm.rotation.x = a * .8; return;
    }
    const A = this.actions, s = this.speed; if (!A.Idle) return;
    // target weights from speed: idle <0.3 < walk <3.2 < run
    let wi = 0, ww = 0, wr = 0;
    if (s < .3) wi = 1; else if (s < 2.4) { const t = (s - .3) / 2.1; wi = 1 - t; ww = t; } else { const t = Math.min(1, (s - 2.4) / 2.2); ww = 1 - t; wr = t; }
    const k = Math.min(1, dt * 10);
    for (const [n, w] of [['Idle', wi], ['Walk', ww], ['Run', wr]]) { const a = A[n]; if (a) a.setEffectiveWeight(THREE.MathUtils.lerp(a.getEffectiveWeight(), w, k)); }
    const dir = this.dir ?? 1; A.Walk?.setEffectiveTimeScale(Math.max(.3, s / 1.7) * dir); A.Run?.setEffectiveTimeScale(Math.max(.4, s / 4.6) * dir);
    this.mixer.update(dt);
  }
  // run after update(): re-apply procedural layer on top of the animated pose
  applyFX() { if (this.fx) this.fx.apply(); }
}
