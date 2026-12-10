import * as THREE from 'three';

// Deterministic RNG so the world looks identical every load
export function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }

function valueNoise(n, cell, rnd) {
  const g = n / cell + 1, grid = new Float32Array(g * g);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = grid[y0 * g + x0], b = grid[y0 * g + (x0 + 1) % (g - 1 || 1)], c = grid[((y0 + 1) % (g - 1 || 1)) * g + x0], d = grid[((y0 + 1) % (g - 1 || 1)) * g + (x0 + 1) % (g - 1 || 1)];
    out[y * n + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  }
  return out;
}
// fractal noise field, tileable-ish (wraps on grid edges)
export function fbm(n, rnd, octaves = [[64, .5], [16, .3], [4, .2]]) {
  const out = new Float32Array(n * n);
  for (const [cell, amp] of octaves) { const v = valueNoise(n, cell, rnd); for (let i = 0; i < out.length; i++) out[i] += v[i] * amp; }
  return out;
}

function normalFromHeight(h, n, strength) {
  const c = canvas(n), ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
    const i = (y * n + x) * 4; img.data[i] = (nx / l * .5 + .5) * 255; img.data[i + 1] = (ny / l * .5 + .5) * 255; img.data[i + 2] = (nz / l * .5 + .5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return c;
}

function tex(c, srgb, repeat = true, aniso = 8) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.generateMipmaps = true; return t;
}

// Build a PBR texture set from a colour function colorFn(x,y,height)->[r,g,b] 0..255
function makeSet(n, seed, octaves, colorFn, normalStrength = 2.5) {
  const rnd = mulberry(seed), h = fbm(n, rnd, octaves);
  const c = canvas(n), ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = h[y * n + x], [r, g, b] = colorFn(x, y, v, rnd), i = (y * n + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { map: tex(c, true), normalMap: tex(normalFromHeight(h, n, normalStrength), false) };
}
const mix = (a, b, t) => a + (b - a) * t;
const lerp3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];

export function createTextures(res = 512) {
  const T = {};
  T.grass = makeSet(res, 11, [[64, .45], [16, .35], [4, .2]], (x, y, v, r) => { const j = r() * 10 - 5; const c = lerp3([58, 68, 44], [96, 104, 62], v); return [c[0] + j, c[1] + j, c[2] + j * .6]; }, 3);
  T.dirt = makeSet(res, 12, [[64, .4], [16, .35], [4, .25]], (x, y, v, r) => { const j = r() * 12 - 6; const c = lerp3([76, 64, 50], [116, 100, 80], v); return [c[0] + j, c[1] + j, c[2] + j]; }, 3.5);
  T.asphalt = makeSet(res, 13, [[32, .25], [8, .3], [2, .45]], (x, y, v, r) => { const j = r() * 14 - 7; const g = mix(52, 86, v) + j; return [g, g + 1, g + 3]; }, 4);
  T.concrete = makeSet(res, 14, [[64, .35], [16, .35], [4, .3]], (x, y, v, r) => { const j = r() * 8 - 4; const g = mix(120, 168, v) + j; return [g, g, g - 3]; }, 3);
  T.brick = (() => {
    const n = res, rnd = mulberry(15), h = new Float32Array(n * n), c = canvas(n), ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
    const bw = n / 8, bh = n / 16;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const row = Math.floor(y / bh), off = (row % 2) * bw / 2, xx = (x + off) % n, bx = xx % bw, by = y % bh;
      const mortar = bx < 3 || by < 3, id = Math.floor(xx / bw) + row * 17, seed = ((id * 9301 + 49297) % 233280) / 233280;
      const nz = rnd(); h[y * n + x] = mortar ? .1 : .7 + nz * .2;
      const i = (y * n + x) * 4;
      if (mortar) { const g = 120 + nz * 20; img.data[i] = g; img.data[i + 1] = g - 4; img.data[i + 2] = g - 10; }
      else { const k = .8 + seed * .4 + (nz - .5) * .1; img.data[i] = 112 * k; img.data[i + 1] = 66 * k; img.data[i + 2] = 52 * k; }
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { map: tex(c, true), normalMap: tex(normalFromHeight(h, n, 3), false) };
  })();
  T.wood = (() => {
    const n = res, rnd = mulberry(16), h = new Float32Array(n * n), c = canvas(n), ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
    const noise = fbm(n, rnd, [[128, .3], [8, .3], [2, .4]]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const plank = Math.floor(x / (n / 6)), px = x % (n / 6), edge = px < 3, grain = Math.sin(y * .04 + noise[y * n + x] * 14 + plank * 3) * .5 + .5;
      const v = edge ? .05 : .4 + grain * .35 + noise[y * n + x] * .2; h[y * n + x] = v;
      const k = edge ? .35 : .65 + grain * .35, i = (y * n + x) * 4;
      img.data[i] = 98 * k + plank * 3; img.data[i + 1] = 78 * k; img.data[i + 2] = 54 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { map: tex(c, true), normalMap: tex(normalFromHeight(h, n, 2.5), false) };
  })();
  // rust / grime overlay for metal props
  T.rust = makeSet(256, 17, [[32, .5], [8, .3], [2, .2]], (x, y, v) => { const t = Math.max(0, (v - .45) * 2.2); const c = lerp3([150, 150, 148], [112, 60, 30], Math.min(1, t)); return c; }, 2);
  // chain-link fence (alpha tested)
  T.chain = (() => {
    const n = 128, c = canvas(n), ctx = c.getContext('2d'); ctx.clearRect(0, 0, n, n);
    ctx.strokeStyle = '#9ea2a0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const s = n / 4;
    for (let i = -2; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s + n, n); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * s, n); ctx.lineTo(i * s + n, 0); ctx.stroke(); }
    const t = tex(c, true); return t;
  })();
  // soft round blood / scorch decal
  T.splat = (() => {
    const n = 128, c = canvas(n), ctx = c.getContext('2d'), rnd = mulberry(18);
    const g = ctx.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2 * .85);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.6, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, d = 20 + rnd() * 34, r = 2 + rnd() * 6; ctx.beginPath(); ctx.arc(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, r, 0, 6.283); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); }
    return tex(c, true, false);
  })();
  return T;
}
