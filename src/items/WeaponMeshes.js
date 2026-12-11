import * as THREE from 'three';
import { WEAPONS } from './Items.js';

// Procedural weapon models. Origin = grip, +Y runs along the weapon (away from the hand), units = metres.
const mat = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function cyl(rt, rb, len, material, y = 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, 8), material); m.position.y = y + len / 2; m.castShadow = true; return m; }
function box(w, h, d, material, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.castShadow = true; return m; }

export function buildWeaponMesh(id) {
  const g = new THREE.Group(), d = WEAPONS[id]; if (!d) return g;
  const wood = mat(d.color || 0x6b5238, 0.9), steel = mat(0x8c9094, 0.35, 0.8), dark = mat(0x2a2b2d, 0.6, 0.4);
  switch (id) {
    case 'stick': g.add(cyl(0.016, 0.022, 0.7, wood, -0.1)); break;
    case 'bat': case 'nailbat': {
      g.add(cyl(0.022, 0.014, 0.18, wood, -0.12)); g.add(cyl(0.04, 0.022, 0.6, wood, 0.05));
      if (id === 'nailbat') for (let i = 0; i < 9; i++) { const n = box(0.008, 0.035, 0.008, steel, 0, 0.3 + (i % 3) * 0.08, 0); const a = (i / 9) * Math.PI * 2; n.position.x = Math.cos(a) * 0.045; n.position.z = Math.sin(a) * 0.045; n.rotation.z = -Math.cos(a) * 1.0; n.rotation.x = Math.sin(a) * 1.0; g.add(n); }
      break; }
    case 'pipe': g.add(cyl(0.02, 0.02, 0.8, mat(0x6e7172, 0.5, 0.7), -0.15)); g.add(cyl(0.028, 0.028, 0.06, mat(0x5b5e5f, 0.6, 0.7), 0.6)); break;
    case 'axe': g.add(cyl(0.02, 0.025, 0.85, wood, -0.15)); g.add(box(0.03, 0.16, 0.2, steel, 0, 0.62, 0.09)); g.add(box(0.04, 0.05, 0.07, dark, 0, 0.62, -0.03)); break;
    case 'katana': g.add(cyl(0.016, 0.016, 0.22, mat(0x1d1d20, 0.8), -0.12)); g.add(box(0.07, 0.012, 0.07, mat(0xb08d3a, 0.4, 0.7), 0, 0.1, 0)); g.add(box(0.008, 0.82, 0.032, mat(0xcfd2d6, 0.2, 0.95), 0, 0.52, 0)); break;
    case 'pistol': g.add(box(0.04, 0.12, 0.05, dark, 0, 0.0, 0)); g.add(box(0.035, 0.035, 0.2, dark, 0, 0.09, 0.07)); g.children[1].rotation.x = 0; break;
  }
  return g;
}
export function weaponLength(id) { return { stick: 0.6, bat: 0.65, nailbat: 0.65, pipe: 0.65, axe: 0.8, katana: 0.9, pistol: 0.2 }[id] || 0.5; }
