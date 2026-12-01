// Ember Harvest — tuning constants. One place for every number the game
// balances on, so a balance pass never has to hunt through the logic.
export const VIEW = { W: 1280, H: 800 };

export const PLAYER = {
  RADIUS: 22,
  ACCEL: 2600,          // px/s^2 from keys
  MAX_SPEED: 560,
  MOUSE_PULL: 14,       // spring strength toward the pointer
  INVULN_SECONDS: 2.0, // grace after a hit
  START_X: 640,
  START_Y: 560,
};

export const EMBER = {
  RADIUS: 13,
  CATCH_RADIUS: 34,     // generous: catching should feel good
  BASE_POINTS: 100,
  MIN_SPEED: 70,
  MAX_SPEED: 150,
};

export const MOTE = {
  RADIUS: 17,
  HIT_RADIUS: 34,       // player radius + mote radius, roughly
  NEAR_MISS_RADIUS: 78, // inside this without touching: bonus
  NEAR_MISS_POINTS: 25,
  MIN_SPEED: 120,
  MAX_SPEED: 210,
};

export const WAVES = {
  EMBERS_PER_WAVE: 12,  // catches needed to climb one wave
  EMBER_INTERVAL_START: 1.05,
  EMBER_INTERVAL_MIN: 0.45,
  EMBER_INTERVAL_STEP: 0.06,
  MOTE_INTERVAL_START: 2.6,
  MOTE_INTERVAL_MIN: 1.1,
  MOTE_INTERVAL_STEP: 0.18,
  MAX_MOTES: 9,
  SPEED_STEP: 0.07,      // +7% drift speed per wave
};

export const COMBO = {
  PER_STEP: 4,           // every 4 catches without a miss: +1x
  MAX_MULTIPLIER: 5,
};

export const LIVES = 3;

export const COLORS = {
  bgTop: '#0b0d2a',
  bgBottom: '#070818',
  emberCore: '#ffe9a3',
  emberGlow: '#ffb52e',
  moteCore: '#ff3b5c',
  moteGlow: '#8a0f2b',
  shipBody: '#7fe7ff',
  shipGlow: '#2fa8ff',
  hudText: '#f4f6ff',
  hudDim: '#9aa3c7',
  gold: '#ffd34d',
};
