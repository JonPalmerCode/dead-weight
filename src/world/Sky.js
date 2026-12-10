import * as THREE from 'three';

// Overcast sky dome: soft grey gradient with drifting cloud banding. Daytime only.
export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uTop: { value: new THREE.Color(0x7d8791) }, uHorizon: { value: new THREE.Color(0xb4b8b6) }, uLow: { value: new THREE.Color(0x8d9190) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uTop,uHorizon,uLow; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 col = mix(uHorizon, uTop, smoothstep(0., .75, y));
        col = mix(col, uLow, smoothstep(0., -.25, y));
        vec2 uv = d.xz / (abs(y) + .35) * 1.2 + vec2(uTime * .004, uTime * .002);
        float c = fbm(uv * 1.4);
        float cloud = smoothstep(.35, .8, c) * smoothstep(-.05, .3, y);
        col = mix(col, col * .8 + vec3(.05), cloud * .55);
        col += (fbm(uv * 3.2) - .5) * .05 * smoothstep(0., .4, y);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
