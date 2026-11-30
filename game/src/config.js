// Every tuning number, timing and colour in one place. The whole game runs in a fixed 1280x720
// logical arena that the canvas scales to the window, so no rule below depends on screen size and
// both players always see the same stage.
//
// Timings are in seconds of game time (60 fixed steps each second), so a frame rate change never
// changes how a move feels.

/** The arena: the floor both fighters stand on and the walls they may not cross. */
export const ARENA = {
  width: 1280,
  height: 720,
  groundY: 612,
  wallLeft: 56,
  wallRight: 1224,
};

/** One simulation step: 1/60 s, fixed, whatever the display does. */
export const STEP = 1 / 60;

/** How close two fighters may stand before their bodies push apart. */
export const BODY_GAP = 30;

/** Physics that applies to every fighter. */
export const GRAVITY = 2400;
export const JUMP_SPEED = 940;

/** A round is 60 seconds; the first to take two rounds wins the match. */
export const ROUND = {
  seconds: 60,
  roundsToWin: 2,
  announceIn: 1.1,
  fightIn: 0.85,
  koPause: 2.4,
};

/** How long after the player last pressed a key the takeover demo walks in for player 2. */
export const DEMO = {
  idleSeconds: 5,
};

/**
 * Hit-pause: the seconds a hard hit freezes the whole world, so the blow reads. A light hit takes
 * three frames (50 ms), a heavy six (100 ms) and a super fourteen (240 ms), so a big hit reads
 * hardest; the effects and the shake keep moving through the freeze.
 */
export const HITSTOP = {
  light: 0.05,
  heavy: 0.1,
  special: 0.13,
  super: 0.24,
};

/** Visual feel: shake strength and trail lengths are here, not in the renderer. */
export const FEEL = {
  shakeDecay: 34,
  maxTrail: 5,
};

/** The HUD's clock and meter numbers, shared by combat and the interface. */
export const METER = {
  max: 100,
  gainPerBlock: 4,
  gainPerTake: 6,
  gainPerDeal: 3,
  /** A full bar turns gold and offers the super; the bar empties by the super's cost. */
  superCost: 100,
};

/** The language and the title the page and the HUD carry. */
export const TEXT = {
  title: 'EMBERLINE',
  /** The build's own banner, mirrored by GAME_BANNER in the handing-in main.ts. */
  banner: 'EMBERLINE v2 — two player fighting game',
  subtitle: 'Two fighters. One line of fire.',
};

/**
 * The roster. Each fighter has its own palette, silhouette proportions and quote, so the two read
 * apart at a glance by colour and shape alone, not by a name floating over them.
 */
export const FIGHTERS = {
  solene: {
    id: 'solene',
    name: 'SOLENE',
    title: 'the Ember Monk',
    quote: 'Warm hands, cold nerve.',
    superName: 'EMBER WAVE',
    accent: '#ff9a4d',
    accentDeep: '#c9551e',
    skin: '#f3c7a2',
    hair: '#57241a',
    cloth: '#2d3350',
    clothLight: '#4a5a86',
    trim: '#ffd08a',
    reach: 1.04,
    scaleX: 0.94,
    stanceLean: 3,
    archetype: 'striker',
    speed: 1,
    maxHealth: 104,
  },
  kestrel: {
    id: 'kestrel',
    name: 'KESTREL',
    title: 'the Iron Gale',
    quote: 'Nothing holds the wind.',
    superName: 'GALE SPIKE',
    accent: '#59d7ff',
    accentDeep: '#1a6f96',
    skin: '#d9a578',
    hair: '#1c2a3a',
    cloth: '#24303f',
    clothLight: '#3c5a72',
    trim: '#a9ecff',
    reach: 1.02,
    scaleX: 0.86,
    stanceLean: 5,
    archetype: 'brawler',
    speed: 0.97,
    maxHealth: 104,
  },
};

/** The stage: a dusk ridge with three parallax bands. */
export const PALETTE = {
  skyTop: '#1a1030',
  skyMid: '#4b2350',
  skyLow: '#a84b4f',
  sun: '#ffcf8a',
  haze: '#e2805f',
  farRidge: '#3a2247',
  midRidge: '#2a1c38',
  nearRidge: '#1b1527',
  floor: '#241a26',
  floorLine: '#3c2c3e',
  stone: '#33253a',
  ember: '#ffb066',
  text: '#fdf1e4',
  muted: '#b394a0',
  panel: '#180f1e',
  health: '#ffbf5e',
  healthDeep: '#cf5b26',
  chip: '#ff5a45',
  meter: '#67e0ff',
  meterFull: '#ffd36b',
  block: '#9fe8ff',
  p1: '#ff9a4d',
  p2: '#59d7ff',
};

/** How much of the super meter a landed hit of each move builds. */
export const METER_GAIN = {
  jab: 5,
  kick: 9,
  upper: 11,
  special: 12,
  super: 20,
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_TITLE = '"Impact", "Haettenschweiler", "Arial Black", sans-serif';

/** Where the sound and music volume live between visits. */
export const AUDIO_KEY = 'emberline.volume';

/** How fast a chip of health regenerates toward its chip fraction. */
export const CHIP_SPEED = 0.55;

/** The fastest a fighter walks. */
export const WALK = 250;

/** The meter a bolt costs. */
export const SPECIAL_COST = 25;

/**
 * The two stages: the ridge at dusk and the hall of banded stone at night. `variant` picks which
 * builder paints the bands; the two carry their own palettes, so neither reads as a recolour of
 * the other. A round picks a different stage from the one before it.
 */
export const STAGES = { RIDGE: 'ridge', HALL: 'hall' };

export const STAGE_LOOKS = {
  ridge: {
    id: STAGES.RIDGE,
    name: 'EMBER RIDGE',
    variant: 'outdoor',
    skyTop: '#1a1030',
    skyMid: '#4b2350',
    skyLow: '#a84b4f',
    haze: '#e2805f',
    sun: '#ffcf8a',
    farRidge: '#3a2247',
    midRidge: '#2a1c38',
    nearRidge: '#1b1527',
    floor: '#241a26',
    floorLine: '#3c2c3e',
    stone: '#33253a',
    ember: '#ffb066',
    flash: '#ffcf8a',
  },
  hall: {
    id: STAGES.HALL,
    name: 'EMBER HALL',
    variant: 'hall',
    skyTop: '#0b1220',
    skyMid: '#14304a',
    skyLow: '#3d6b8a',
    haze: '#54809c',
    sun: '#dff1ff',
    wall: '#2b333f',
    farRidge: '#1d2c3a',
    midRidge: '#232b3a',
    nearRidge: '#141a24',
    floor: '#1c232e',
    floorLine: '#41566e',
    stone: '#2b3542',
    ember: '#ffcf8a',
    glow: '#ff9a4d',
    coal: '#b3491f',
    trim: '#e4b16a',
    flash: '#bfe4ff',
  },
};
