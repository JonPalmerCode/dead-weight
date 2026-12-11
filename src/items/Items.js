// Item definitions. Melee numbers are tuned against walker hp 110 / bruiser hp 280.
export const WEAPONS = {
  fists:   { name: 'Fists',     kind: 'melee', dmg: 7,  reach: 1.5,  arc: 55, windup: 0.14, total: 0.4,  knock: 0.5, dur: Infinity, shake: 0.12, noise: 4 },
  stick:   { name: 'Stick',     kind: 'melee', dmg: 15, reach: 2.0,  arc: 60, windup: 0.15, total: 0.45, knock: 0.8, dur: 12, shake: 0.2, noise: 7, color: 0x6b5238 },
  bat:     { name: 'Bat',       kind: 'melee', dmg: 26, reach: 2.2,  arc: 62, windup: 0.18, total: 0.55, knock: 1.1, dur: 22, shake: 0.3, noise: 9, color: 0x8a6d44 },
  nailbat: { name: 'Nail Bat',  kind: 'melee', dmg: 40, reach: 2.2,  arc: 62, windup: 0.18, total: 0.58, knock: 1.1, dur: 22, shake: 0.38, noise: 9, color: 0x8a6d44, nails: true },
  pipe:    { name: 'Lead Pipe', kind: 'melee', dmg: 34, reach: 2.1,  arc: 58, windup: 0.2,  total: 0.6,  knock: 1.4, dur: 32, shake: 0.4, noise: 10, color: 0x6e7172 },
  axe:     { name: 'Axe',       kind: 'melee', dmg: 62, reach: 2.1,  arc: 66, windup: 0.28, total: 0.8,  knock: 1.6, dur: 36, shake: 0.55, noise: 10, color: 0x55524d },
  katana:  { name: 'Katana',    kind: 'melee', dmg: 52, reach: 2.5,  arc: 80, windup: 0.12, total: 0.4,  knock: 0.7, dur: 48, shake: 0.35, noise: 8, color: 0xc9ccd0, rare: true },
  pistol:  { name: 'Pistol',    kind: 'gun',   dmg: 70, range: 32, spread: 0.02, total: 0.35, dur: Infinity, shake: 0.5, noise: 34, color: 0x2b2d30 },
};
export const CONSUMABLES = {
  nails:   { name: 'Nails',          stack: 20, desc: 'Combine with a bat' },
  rocks:   { name: 'Rocks',          stack: 6,  desc: 'R to throw and lure zombies' },
  grenade: { name: 'Grenade',        stack: 5,  desc: 'G to throw' },
  medkit:  { name: 'Medkit',         stack: 3,  desc: 'H to heal 60', heal: 60 },
  bandage: { name: 'Bandage',        stack: 6,  desc: 'H to heal 25', heal: 25 },
  ammo:    { name: 'Pistol round',   stack: 12, desc: 'Fires the pistol' },
  gp_frame:{ name: 'Pistol frame',   stack: 1,  desc: 'Gun part 1 of 3', part: 'pistol' },
  gp_barrel:{ name: 'Pistol barrel', stack: 1,  desc: 'Gun part 2 of 3', part: 'pistol' },
  gp_grip: { name: 'Pistol grip',    stack: 1,  desc: 'Gun part 3 of 3', part: 'pistol' },
  tower_key:{ name: 'Tower key', stack: 1, desc: 'Opens the radio compound gate' },
  backpack:{ name: 'Backpack',       stack: 1,  desc: 'Carry more weapons' },
};
// Crafting: small and sensible. Gun assembly is automatic once all three parts are held.
export const RECIPES = [
  { id: 'nailbat', name: 'Nail Bat', needs: { weapon: 'bat', nails: 4 }, makes: { weapon: 'nailbat' }, note: 'More damage, same durability' },
  { id: 'medkit',  name: 'Medkit',   needs: { bandage: 3 }, makes: { item: 'medkit', n: 1 }, note: 'Three bandages' },
];
export const LABEL = { ...Object.fromEntries(Object.entries(WEAPONS).map(([k, v]) => [k, v.name])), ...Object.fromEntries(Object.entries(CONSUMABLES).map(([k, v]) => [k, v.name])) };
