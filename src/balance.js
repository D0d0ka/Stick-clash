// All gameplay tuning lives here. Times are seconds, distances are world pixels.
export const BALANCE = {
  world: { width: 1440, height: 720, floor: 620, gravity: 1800 },
  fighter: { health: 100, speed: 300, acceleration: 2300, friction: 1900, jump: 800, width: 28, height: 68, maxFall: 1500, knockbackDrag: 1800 },
  sword: { knockback: 440, damage: 12, cooldown: 0.32, range: 88, animation: 0.19 },
  shield: { hits: 5, recovery: 6 },
  axe: { knockback: 700, damage: 23, cooldown: 0.9, range: 92, animation: 0.33 },
  spear: { damage: 17, cooldown: 1.15, speed: 1150, duration: 0.23 },
  mace: { baseDamage: 12, damagePerPixel: 0.075, maxDamage: 48, cooldown: 0.45, downSpeed: 880, bounce: 800, range: 52 },
  wind: { animation: 0.2, cooldown: 4.5, launch: 1050 },
  bow: { cooldown: 0.4, maxCharge: 1.25, minDamage: 7, maxDamage: 24, minSpeed: 330, maxSpeed: 1150, gravity: 570 },
  crossbow: { loadTime: 1.7, damage: 21, speed: 1100, gravity: 150 },
  trident: { maxCharge: 1.25, minDamage: 16, maxDamage: 38, minSpeed: 460, maxSpeed: 1050, gravity: 850, pickupRadius: 48, pickupDelay: 0.4 },
  input: { deadzone: 0.35, minimumMove: 0.12, menuRepeat: 0.19 },
};
export const COLORS = [
  { name: 'Tangerine', hex: '#f36942' }, { name: 'Lagoon', hex: '#47c9b0' },
  { name: 'Lilac', hex: '#b69aef' }, { name: 'Sunflower', hex: '#edc44c' },
  { name: 'Bluebird', hex: '#6ca6f5' }, { name: 'Rose', hex: '#ee83ac' },
];
export const SLOTS = ['Y', 'X', 'A', 'B'];
export const PS_SLOTS = ['△', '□', '×', '○'];
export const WEAPONS = [
  { id: 'sword', name: 'Sword', type: 'QUICK MELEE', description: 'A quick slash. Short reach, fast recovery.', action: 'Press or hold to slash', tag: 'FAST' },
  { id: 'shield', name: 'Shield', type: 'DEFENSE', description: 'Block 5 hits from either side. Axes break it instantly.', action: 'Hold to guard · 6s recovery', tag: 'GUARD' },
  { id: 'axe', name: 'Axe', type: 'HEAVY MELEE', description: 'A heavy swing that shatters an active shield.', action: 'Press or hold to swing', tag: 'BREAK' },
  { id: 'spear', name: 'Spear', type: 'DASH ATTACK', description: 'Burst forward and strike once as you pass through.', action: 'Press to dash horizontally', tag: 'DASH' },
  { id: 'mace', name: 'Mace', type: 'AERIAL MELEE', description: 'Fall farther, hit harder. Shatter shields on impact; damaging hits bounce you up.', action: 'Press in the air to plunge', tag: 'COMBO' },
  { id: 'wind', name: 'Wind Charge', type: 'MOVEMENT', description: 'Launch skyward. Pair with a mace for a big finish.', action: 'Press to launch · 4.5s recovery', tag: 'LIFT' },
  { id: 'bow', name: 'Bow', type: 'CHARGED SHOT', description: 'Charge a longer, stronger shot. Release to fire.', action: 'Hold to charge · release to shoot', tag: 'CHARGE' },
  { id: 'crossbow', name: 'Crossbow', type: 'LOADED SHOT', description: 'Load once. Stay ready. Press again to fire.', action: 'Press to load · press again to fire', tag: 'LOAD' },
  { id: 'trident', name: 'Trident', type: 'THROWN WEAPON', description: 'A powerful throw. Touch it to reclaim it.', action: 'Hold to charge · release to throw', tag: 'RETRIEVE' },
];
export const PLATFORMS = [
  { x: 82, y: 465, w: 285 }, { x: 555, y: 340, w: 330 }, { x: 1073, y: 465, w: 285 },
  { x: 0, y: 620, w: 1440, floor: true },
];
