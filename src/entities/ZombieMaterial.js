import * as THREE from 'three';

// Turns the stock soldier material into rotting, blood-caked skin/clothes via a shader patch.
// Blood is driven by noise in bind-pose space (z = height in the soldier mesh), so it sticks to the body.
const cache = new Map();

export function zombieMaterial(src, { tint = [0.62, 0.7, 0.58], seed = 1, gore = 0.6, isVisor = false } = {}) {
  const key = `${src.uuid}|${tint}|${seed}|${gore}|${isVisor}`; if (cache.has(key)) return cache.get(key);
  const m = src.clone(); m.roughness = 0.85; m.metalness = 0.0;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: new THREE.Vector3(...tint) }; sh.uniforms.uSeed = { value: seed }; sh.uniforms.uGore = { value: gore };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBind; uniform vec3 uTint; uniform float uSeed, uGore;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fb(vec3 p){ return n3(p)*.55 + n3(p*2.1)*.3 + n3(p*4.3)*.15; }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      ${isVisor ? 'diffuseColor.rgb *= vec3(.35,.3,.3);' : `
      vec3 sp = vBind * .045 + uSeed * 7.3;
      float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11));
      vec3 rot = mix(vec3(lum), diffuseColor.rgb, .4) * uTint * vec3(.82,.9,.78);
      float dirt = fb(sp * 1.6);
      rot *= .75 + dirt * .55;
      float b1 = smoothstep(.62 - uGore*.1, .78 - uGore*.1, fb(sp * 1.2 + 11.));
      float b2 = smoothstep(.62, .8, fb(sp * 2.4 + 3.)) * uGore * .8;
      float drip = smoothstep(.0, 1., fb(vec3(vBind.x*.09, vBind.y*.09, vBind.z*.012) + uSeed)) * smoothstep(120., 40., vBind.z) * uGore;
      float blood = clamp(b1 * uGore + b2 + drip * .3, 0., 1.);
      vec3 bcol = mix(vec3(.30,.02,.015), vec3(.11,.008,.008), fb(sp * 3.1));
      diffuseColor.rgb = mix(rot, bcol, blood * .85);`}`);
  };
  m.customProgramCacheKey = () => key;
  cache.set(key, m); return m;
}
