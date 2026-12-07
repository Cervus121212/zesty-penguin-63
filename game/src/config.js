// Stadium Strikers — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full match lasts 3 minutes of playing time. */
export const MATCH_SECONDS = 180;

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle inside the stadium stands. */
export const PITCH = { x: 72, y: 96, w: 1136, h: 528 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

/** Goal mouth height; goals sit on the left and right pitch edges. */
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;

/** Team ids: 0 = Ember Foxes (red, the player, attacks right), 1 = Azure Wolves. */
export const TEAM = { FOXES: 0, WOLVES: 1 };

export const TEAMS = [
  { name: 'Ember Foxes', short: 'FOX', colour: '#e5484d', dark: '#a32e32', trim: '#ffd166' },
  { name: 'Azure Wolves', short: 'WLF', colour: '#3a86ff', dark: '#2456b8', trim: '#e8f1ff' },
];

export const PLAYER = {
  radius: 15,
  walkSpeed: 255,
  sprintSpeed: 345,
  accel: 2600,
  staminaMax: 100,
  staminaDrain: 26,
  staminaRegen: 15,
  kickCooldown: 0.45,
};

export const BALL = {
  radius: 9,
  friction: 0.85, // exponential damping per second while rolling
  stopSpeed: 14,
  dribbleRadius: 30,
  dribbleSpeed: 300,
  passSpeed: 560,
  shotMin: 520,
  shotMax: 950,
  chargeTime: 0.9, // seconds of holding Space for a full-power shot
};

export const AI = {
  chaseRadius: 9999,
  shootRange: 300,
  passWhenPressed: 46,
  keeperLine: 34, // how far off his goal line the keeper stands
  reaction: 0.12,
};

export const GOAL_CELEBRATION = 2.8; // seconds the GOAL banner holds the match

export const PALETTE = {
  stands: '#20242e',
  standsDark: '#171a21',
  crowdA: '#f2c94c',
  crowdB: '#e8e8e8',
  crowdC: '#ff8fa3',
  crowdD: '#7dd3fc',
  grassA: '#3f9e4d',
  grassB: '#379141',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  hud: '#10131a',
  hudEdge: '#2c3342',
  text: '#f4f6f8',
  muted: '#aab2c0',
  gold: '#ffd166',
  ball: '#f8f9fa',
  shadow: 'rgba(0,0,0,0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (most goals in one match) is kept between visits. */
export const BEST_KEY = 'stadium-strikers.best-goals';
