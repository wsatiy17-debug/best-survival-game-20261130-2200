// Embervale — every tuning number and colour in one place.
// The world is a fixed 2600x1800 meadow; the renderer shows a 1280x720
// window of it through a camera that follows the player, so no rule below
// depends on the screen size.

export const WORLD = { width: 2600, height: 1800, tile: 52 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn), in seconds of play. */
export const DAY_SECONDS = 150;
/** Daytime bands inside one day, in seconds: dawn, day, dusk, night. */
export const DAY_BANDS = { dawnEnd: 12, dayEnd: 92, duskEnd: 108, nightEnd: 142 };

export const PLAYER = {
  radius: 20,
  speed: 215,
  swingSeconds: 0.38,
  gatherRange: 125,
  attackRange: 145,
  axeDamage: 34,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerPerSecond: 0.34,
  warmthNightDrain: 2.4,
  warmthDayGain: 6,
  starveDamage: 3,
  freezeDamage: 2,
  regenPerSecond: 1.6,
  shelterRegen: 3.2,
  berryHunger: 30,
  berryHeal: 4,
  wolfBite: 8,
};

export const WOLF = {
  radius: 22,
  speed: 165,
  stalkSpeed: 95,
  hp: 100,
  biteRange: 62,
  biteCooldown: 1.2,
  fleeHp: 30,
  /** A lit campfire keeps a wolf this far away. */
  fireKeepAway: 250,
  peltFiber: 2,
};

export const RESOURCE = {
  tree: { swings: 3, yield: { wood: 3 }, radius: 26 },
  rock: { swings: 4, yield: { stone: 3 }, radius: 26 },
  bush: { swings: 2, yield: { berry: 2 }, radius: 24 },
  grass: { swings: 1, yield: { fiber: 1 }, radius: 20 },
};

export const CAMPFIRE_LIGHT = 260;
export const TORCH_LIGHT = 170;
export const SHELTER_RADIUS = 200;

export const PALETTE = {
  grassA: '#5d8f4a',
  grassB: '#548541',
  grassDry: '#7d9a4e',
  dirt: '#8a6b46',
  pond: '#3f7fa8',
  pondDeep: '#2f6a90',
  pine: '#2e6b34',
  pineDark: '#24592b',
  oak: '#4c8a3f',
  oakLight: '#6fae4e',
  trunk: '#6b4a2b',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c94f6d',
  berryBush: '#3f7a37',
  flower: '#e8b93c',
  playerCloak: '#3f7d5a',
  playerHat: '#d9b45b',
  playerSkin: '#e8c39a',
  wolf: '#5a5f6b',
  wolfDark: '#434753',
  wolfEye: '#ffd23e',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireOuter: '#e5532e',
  night: '#0a1230',
  dusk: '#3a2a55',
  hudPanel: 'rgba(16, 22, 18, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b9c4a8',
  barHealth: '#e5534b',
  barHunger: '#f2a93c',
  barWarmth: '#4fc3f7',
  barTrack: 'rgba(0, 0, 0, 0.45)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'embervale.best';
