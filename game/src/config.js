// Pasar Malam Brawl — tuning + fighter definitions.
// One job: every number the fight runs on lives here, so balance can be
// read (and argued about) without touching the engine or the renderer.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const GROUND_Y = 600; // feet stand on this line
export const GRAVITY = 1.6;
export const JUMP_VELOCITY = -21;
export const WALK_SPEED = 4.6;
export const DASH_SPEED = 11;
export const DASH_FRAMES = 10;
export const ROUND_TIME = 60; // seconds
export const ROUNDS_TO_WIN = 2; // best of 3
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const HITSTOP_LIGHT = 4; // frames frozen on a jab landing
export const HITSTOP_HEAVY = 8; // frames frozen on a heavy / special landing
export const CHIP_DAMAGE = 1; // damage a blocked hit still deals
export const METER_ON_HIT_DEALT = 9;
export const METER_ON_HIT_TAKEN = 5;
export const METER_ON_BLOCK = 4;

// Frame data: startup / active / recovery in frames at 60 fps, damage in
// health points, reach in pixels from the fighter's chest.
export const MOVES = {
  jab:     { startup: 4,  active: 3,  recovery: 8,  damage: 5,  reach: 78,  knockback: 3,  hitstun: 11, blockstun: 7,  meter: 9 },
  kick:    { startup: 8,  active: 4,  recovery: 13, damage: 9,  reach: 118, knockback: 6,  hitstun: 15, blockstun: 10, meter: 12 },
  heavy:   { startup: 15, active: 4,  recovery: 22, damage: 16, reach: 102, knockback: 11, hitstun: 22, blockstun: 14, meter: 16 },
  special: { startup: 11, active: 6,  recovery: 19, damage: 24, reach: 168, knockback: 16, hitstun: 28, blockstun: 18, meter: 0 },
};

// Two named fighters, two different bodies and two different game plans.
// Rina is quick: shorter reach on the heavy, faster everything, less damage.
// Budi is a wall: slow, long heavy, big damage, more health per trade.
export const FIGHTERS = {
  rina: {
    id: 'rina',
    name: 'RINA',
    title: 'Satay Skewer',
    tagline: 'Fast hands, faster skewers',
    color: '#e63946', // crimson jacket
    trim: '#ffb703', // marigold headband
    skin: '#f2c29b',
    pants: '#2b2d42',
    height: 168, // pixels tall standing
    width: 52,
    walkSpeed: 5.2,
    jumpVelocity: -22,
    damageMul: 0.92,
    // per-move overrides: Rina's jab and kick come out 1-2 frames sooner.
    moveMods: { jab: { startup: 3, recovery: 6 }, kick: { startup: 7 }, heavy: { damage: 14 } },
    specialName: 'SATE TUSUK HUJAN',
    specialColor: '#ff9f1c',
  },
  budi: {
    id: 'budi',
    name: 'BUDI',
    title: 'Krupuk Crusher',
    tagline: 'One cracker, one knockout',
    color: '#2a9d8f', // teal apron
    trim: '#e9c46a', // cracker gold
    skin: '#d9a066',
    pants: '#3d405b',
    height: 148,
    width: 74, // wide silhouette on purpose
    walkSpeed: 3.9,
    jumpVelocity: -19,
    damageMul: 1.12,
    moveMods: { heavy: { damage: 19, reach: 112 }, kick: { damage: 10 }, jab: { recovery: 10 } },
    specialName: 'KRUPUK BADAI',
    specialColor: '#ffd166',
  },
};

// The arena: a night market lane in Yogyakarta at dusk. Stall colours are
// chosen so neither fighter's palette ever blends into the background.
export const STAGE = {
  name: 'Pasar Malam Malioboro',
  skyTop: '#1d3557',
  skyMid: '#e07a5f',
  skyLow: '#f4a261',
  stallLeft: '#8d0801',
  stallRight: '#005f73',
  awningStripe: '#f4f1de',
  ground: '#3a2e39',
  groundLine: '#e9c46a',
  lanternColors: ['#ff6b6b', '#ffd166', '#06d6a0', '#f4a261'],
};

// HUD copy shown under the health bars and on the title screen.
export const CONTROLS = {
  p1: [
    ['Move', 'A / D'],
    ['Jump', 'W'],
    ['Block', 'S (hold)'],
    ['Jab', 'F'],
    ['Kick', 'G'],
    ['Heavy', 'H'],
    ['Special', 'T (full meter)'],
  ],
  p2: [
    ['Move', '← / →'],
    ['Jump', '↑'],
    ['Block', '↓ (hold)'],
    ['Jab', ','],
    ['Kick', '.'],
    ['Heavy', '/'],
    ['Special', 'M (full meter)'],
  ],
};

export function moveOf(fighterId, moveName) {
  const base = MOVES[moveName];
  const mod = (FIGHTERS[fighterId] && FIGHTERS[fighterId].moveMods[moveName]) || {};
  return { ...base, ...mod };
}
