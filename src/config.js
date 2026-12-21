/**
 * Game configuration.
 *
 * Every tunable number lives here so gameplay can be balanced
 * without touching the logic. World units are roughly metres.
 */
export const CONFIG = Object.freeze({
  // Track layout
  LANE_WIDTH: 2.2,
  LANES: Object.freeze([-1, 0, 1]),
  ROAD_HALF_WIDTH: 2.2 * 1.5 + 0.3,
  SHOULDER_WIDTH: 0.9,

  // Camera
  PLAYER_Z: 4, // player's distance in front of the camera
  CAMERA_HEIGHT: 3.2,
  MAX_CAMERA_HEIGHT: 7, // highest the camera rises on tall phone screens
  DRAW_DISTANCE: 80,
  FOG_DEPTH: 18, // objects fade in over this distance

  // Speed (units per second)
  // The run starts at an easy jog and speeds up slightly as the score climbs.
  START_SPEED: 9,
  MAX_SPEED: 24,
  SPEED_PER_METRE: 0.0015, // +1 speed every ~670 m; top speed only after 10 km
  SPEED_EASE: 2, // how quickly the actual speed follows the target (per second)
  TITLE_SPEED: 9,

  // Player physics
  GRAVITY: 28,
  JUMP_VELOCITY: 9.5,
  FAST_FALL_VELOCITY: -16,
  SLIDE_DURATION: 0.7,
  LANE_SWITCH_RATE: 15,
  PLAYER_HEIGHT: 1.7,
  SLIDE_HEIGHT: 0.7,
  BEAM_CLEARANCE: 1.05, // underside of a beam; slide to get below it

  // Spawning
  FIRST_ROW_AT: 40,
  ROW_GAP_FACTOR: 0.9, // gap between rows = speed * factor + min
  ROW_GAP_MIN: 5,
  PROP_SPACING: 6,
  GEM_CHANCE: 0.65,
  TRIPLE_ROW_AFTER: 25, // seconds before 3-obstacle rows can appear

  // Scoring (every source of points is multiplied by the combo multiplier)
  SCORE_PER_UNIT: 0.6,
  SCORE_PER_GEM: 5,
  CLOSE_CALL_POINTS: 10,
  CLOSE_CALL_RANGE: 2.2 * 1.3, // passing a trailer in the next lane counts

  // Power-ups
  POWER_CHANCE: 0.14, // per obstacle row, once the run has warmed up
  POWER_FIRST_AT: 140, // no power-ups in the first stretch of road
  POWER_DURATIONS: Object.freeze({ magnet: 10, shield: 20, double: 10, jump: 10 }),
  MAGNET_RANGE: 18, // crystals closer than this fly to the runner
  JUMP_BOOST: 1.35, // spring shoes jump velocity multiplier
  SHIELD_GRACE: 1, // seconds of invulnerability after the shield breaks
  COMBO_STEP: 5, // crystals per multiplier level
  MAX_MULTIPLIER: 5,
  COMBO_WINDOW: 3.5, // seconds to grab the next crystal before the combo ends

  // Saved data
  STORAGE_KEY: 'canyonDashBest',
  LEADERBOARD_KEY: 'canyonDashRuns',
  MAP_KEY: 'canyonDashMap',
  PROFILE_KEY: 'canyonDashProfile', // store points, owned and equipped items
  MISSIONS_KEY: 'canyonDashMissions',
  AUDIO_KEY: 'canyonDashAudio', // music and sound on/off
  LEADERBOARD_SIZE: 5,

  // Rendering performance
  MAX_PIXEL_RATIO: 2.5,
  PIXEL_BUDGET: 2600000, // most canvas pixels drawn per frame (about 1080p)
  MIN_QUALITY: 0.5,
  SLOW_FRAME_MS: 22,

  OBSTACLES: Object.freeze({
    // `pass` says how to get past: jump over, slide under, dodge (change lane),
    // or ice (no crash, but you skid)
    rock: Object.freeze({ depth: 1.2, width: 1.5, height: 0.9, pass: 'jump' }),
    beam: Object.freeze({ depth: 0.5, width: 2.1, height: 1.7, pass: 'slide' }),
    cart: Object.freeze({ depth: 3.4, width: 1.9, height: 2.6, pass: 'dodge' }), // roof at 2.6
    // Map-specific
    tumbleweed: Object.freeze({ depth: 1.1, width: 1.3, height: 1, pass: 'jump' }), // Canyon
    // Midnight. The cab at the front is lower than the cargo box behind it.
    truck: Object.freeze({ depth: 4.4, width: 1.95, height: 2.75, pass: 'dodge', cab: Object.freeze({ length: 1.4, height: 2.15 }) }),
    ice: Object.freeze({ depth: 2.6, width: 2, height: 0.05, pass: 'ice' }), // Frost
    umbrella: Object.freeze({ depth: 0.6, width: 2.1, height: 2.1, pass: 'slide' }), // Coast
  }),

  // Oncoming trucks: parked until close, then they drive at you. Each truck
  // gets a row to itself with extra room in front, so there is always time
  // to change lane after the previous row.
  TRUCK_CHANCE: 0.22,
  TRUCK_FIRST_AT: 90,
  TRUCK_LEAD: 12, // extra gap before a truck row
  TRUCK_TRIGGER: 20, // starts driving when this close
  TRUCK_SPEED: 6,
  ICE_SLIP: 0.5, // seconds without steering after stepping on ice

  // Rooftops: jump at a trailer or truck while well off the ground to climb onto it
  VAULT_REACH: 1.6, // feet this far below the roof can still pull up
  STEP_UP: 0.65, // a roof this much above your feet counts as "underfoot" (cab -> cargo box)
  CLIMB_TIME: 0.12, // seconds to pull up onto a roof
  ROOFTOP_POINTS: 20,
  COYOTE_TIME: 0.15, // a jump just after running off a roof still counts

  // Revive: spend store points to keep running after a crash (once per run)
  REVIVE_COST: 1500,
  REVIVE_SECONDS: 6, // time to decide
  REVIVE_GRACE: 2, // seconds of protection after reviving
  REVIVE_CLEAR: 30, // obstacles this far ahead are cleared
  REVIVE_SPEED: 0.85, // speed drops a little, then builds back up
});
