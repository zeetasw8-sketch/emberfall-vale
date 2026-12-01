// Emberfall Vale — a survival game. Every tuning number and colour in one place.
// The world is 2400x1600; the camera follows the player and the renderer shows a 1280x720
// window of it. The simulation runs in fixed 1/60 s steps, whatever the display's rate.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn), in seconds of play. */
export const DAY_LENGTH = 75;
/** Day number the signal pyre may be lit from (the vale answers only after 3 dawns). */
export const PYRE_DAY = 3;

export const PLAYER = {
  radius: 16,
  speed: 210,
  gatherRange: 78,
  gatherTime: 0.45,
  axeRange: 78,
  axeDamage: 15,
  axeCooldown: 0.35,
  invulnerable: 1.0,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second; faster at night. */
  hungerDrain: 0.45,
  hungerDrainNight: 0.7,
  /** Health lost per second while starving. */
  starveDamage: 2.5,
  /** Health regained per second beside a lit campfire or inside a shelter. */
  warmRegen: 2.0,
};

export const WOLF = {
  radius: 15,
  speed: 165,
  speedNight: 185,
  hp: 30,
  biteRange: 40,
  biteDamage: 12,
  biteCooldown: 1.2,
  /** Wolves shy from a lit campfire's glow. */
  fireFear: 150,
  meatDrop: 2,
};

export const RESOURCE = {
  treeWood: 3,
  rockStone: 3,
  bushBerries: 3,
  grassFiber: 2,
  /** Berry bushes regrow at dawn. */
  regrowDays: 1,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  shelter: { wood: 8, fiber: 4, label: 'Shelter', key: '2' },
  trap: { wood: 3, stone: 2, label: 'Spike trap', key: '3' },
  pyre: { wood: 10, stone: 5, label: 'Signal pyre', key: '4' },
};

export const FOOD = {
  berryHunger: 12,
  meatHunger: 6,
  mealHunger: 38,
};

export const TRAP = { damage: 30, hits: 2, radius: 20 };
export const CAMPFIRE = { lightRadius: 190, warmRadius: 130 };
export const SHELTER = { radius: 70 };
export const CIRCLE = { x: 1200, y: 300, radius: 110 };

/** Wolf pressure: how many hunt at once, by day (night 1 is a warning, then it grows). */
export function wolvesTonight(day) {
  return Math.min(2 + day, 6);
}

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#1d2f1e',
  grassDusk: '#4a5a3a',
  dirt: '#8a6b48',
  water: '#3f6f8e',
  tree: '#2f6b33',
  treeTrunk: '#6b4a2f',
  rock: '#8d8d94',
  berry: '#c94f6d',
  grassTuft: '#c9b458',
  player: '#f2c94c',
  playerCloak: '#b3543f',
  wolf: '#5a5f6b',
  wolfEyes: '#ffd23f',
  fire: '#ff9a3c',
  fireCore: '#ffe08a',
  trap: '#b08954',
  shelter: '#7a5a38',
  pyre: '#d8d3c8',
  panel: 'rgba(20, 26, 20, 0.82)',
  panelEdge: '#3a4a38',
  text: '#f2efe4',
  muted: '#b9c4a8',
  danger: '#ff6b5e',
  night: 'rgba(8, 12, 40, 0.55)',
  dusk: 'rgba(60, 30, 60, 0.28)',
  dawn: 'rgba(255, 190, 90, 0.10)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-vale.best';
