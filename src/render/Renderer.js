import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { QUALITY, Settings } from '../core/Settings.js';

// Colour grade (muted, slightly desaturated, cool shadows / warm highs) + vignette + faint grain
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSat: { value: 0.82 }, uContrast: { value: 1.06 }, uVig: { value: 0.38 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uSat,uContrast,uVig; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){
      vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
      float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - .18) * uContrast + .18;
      c = mix(c * vec3(.96,1.0,1.05), c * vec3(1.04,1.0,.95), smoothstep(.05,.8,l));
      vec2 q = vUv - .5; float v = 1. - smoothstep(.25, .85, length(q * vec2(1.1,1.)));
      c *= mix(1. - uVig, 1., v);
      c += (rnd(vUv * 900.) - .5) * .012;
      gl_FragColor = vec4(max(c, 0.), t.a);
    }`,
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.composer = null; this.scene = null; this.camera = null;
    this.q = QUALITY[Settings.data.quality] ? Settings.data.quality : 'medium';
    this.pixelScale = 1;      // adaptive scale on top of quality pixel ratio
    this.frames = []; this.lastAdapt = 0;
  }
  get cfg() { return QUALITY[this.q]; }
  setScene(scene, camera) { this.scene = scene; this.camera = camera; this.applyQuality(this.q); }
  cycleQuality() { const k = Object.keys(QUALITY); this.applyQuality(k[(k.indexOf(this.q) + 1) % k.length]); }
  applyQuality(q) {
    this.q = q; Settings.data.quality = q; Settings.save();
    const cfg = this.cfg; this.r.shadowMap.enabled = cfg.shadows;
    this.scene?.traverse((o) => { if (o.isLight && o.shadow) { o.castShadow = cfg.shadows; if (o.shadow.mapSize.x !== cfg.shadowMap) { o.shadow.mapSize.set(cfg.shadowMap, cfg.shadowMap); o.shadow.map?.dispose(); o.shadow.map = null; } } if (o.material) { const m = Array.isArray(o.material) ? o.material : [o.material]; m.forEach((x) => (x.needsUpdate = true)); } });
    this.pixelScale = 1; this.buildComposer(); this.resize(); this.onQuality?.(q);
  }
  buildComposer() {
    this.composer?.dispose?.(); this.composer = null; this.ao = null; this.bloom = null;
    if (!this.scene || !this.cfg.post) return;
    const w = innerWidth, h = innerHeight;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.cfg.ao ? 0 : this.q === 'high' ? 4 : 2 });
    const c = new EffectComposer(this.r, rt);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (this.cfg.ao) {
      this.ao = new GTAOPass(this.scene, this.camera, w, h);
      this.ao.output = GTAOPass.OUTPUT.Default; this.ao.blendIntensity = 0.9;
      this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
      c.addPass(this.ao);
    }
    if (this.cfg.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.16, 0.7, 0.88); c.addPass(this.bloom); }
    this.grade = new ShaderPass(GradeShader); c.addPass(this.grade);
    c.addPass(new OutputPass());
    this.composer = c;
  }
  resize() {
    const dpr = Math.min(devicePixelRatio, this.cfg.pixelRatio) * this.pixelScale;
    this.r.setPixelRatio(dpr); this.r.setSize(innerWidth, innerHeight, false);
    this.composer?.setPixelRatio(dpr); this.composer?.setSize(innerWidth, innerHeight);
    if (this.camera) { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  }
  // Adaptive resolution: if the 1s average frame time is poor, shrink render scale a little (and recover when fast)
  adapt(dt, now) {
    this.frames.push(dt); if (this.frames.length > 60) this.frames.shift();
    if (now - this.lastAdapt < 1200 || this.frames.length < 40) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length; this.lastAdapt = now;
    if (avg > 1 / 50) {
      if (this.pixelScale > 0.55) { this.pixelScale = Math.max(0.55, this.pixelScale - 0.15); this.resize(); }
      else if (this.q === 'high') this.applyQuality('medium');
      else if (this.q === 'medium') this.applyQuality('low');
      this.frames.length = 0;
    } else if (avg < 1 / 62 && this.pixelScale < 1) { this.pixelScale = Math.min(1, this.pixelScale + 0.05); this.resize(); this.frames.length = 0; }
  }
  render(t) {
    if (this.composer) { if (this.grade) this.grade.uniforms.uTime.value = t % 10; this.composer.render(); }
    else this.r.render(this.scene, this.camera);
  }
}
