import { CONFIG as C } from '../config.js';

const Z_MARGIN = 0.3; // extra depth so fast hits are not missed between frames
const X_MARGIN = 0.35; // half the player's width
const GEM_REACH_Z = 0.9;
const GEM_REACH_X = 1;
const GEM_REACH_Y = 0.3;

/**
 * Checks the player against every obstacle and gem.
 *
 * An obstacle hits when it overlaps the player in lane (x) and distance (z);
 * then height decides: boulders can be jumped, beams can be slid under,
 * wagons always hit.
 *
 * Collected gems are flagged with `collected = true`.
 *
 * @param {object[]} entities
 * @param {{x: number, y: number, height: number}} player
 * @param {number} distance distance travelled
 * @returns {{collected: object[], powers: object[], crashed: boolean, hit: object|null,
 *            ice: object|null, vault: object|null}}
 */
/**
 * Height of an obstacle's top where the runner is: a truck's cab is lower
 * than its cargo box.
 */
export function roofAt(e, distance) {
  const cab = C.OBSTACLES[e.kind]?.cab;
  if (!cab) return e.height;
  const intoTruck = C.PLAYER_Z - (e.wz - distance - e.depth / 2); // from its front face
  return intoTruck < cab.length ? cab.height : e.height;
}

/**
 * The roof the runner is standing on (or just above), if any.
 * @returns {{height: number, entity: object|null}}
 */
export function floorUnder(entities, player, distance) {
  let height = 0;
  let entity = null;
  for (const e of entities) {
    if (e.collected || C.OBSTACLES[e.kind]?.pass !== 'dodge') continue;
    const dz = Math.abs(e.wz - distance - C.PLAYER_Z);
    const dx = Math.abs(player.x - e.lane * C.LANE_WIDTH);
    if (dz > e.depth / 2 || dx > e.width / 2) continue;
    const top = roofAt(e, distance);
    // Only a roof you're already up at: walking into a trailer's side is still a crash
    if (player.y >= top - C.STEP_UP && top > height) {
      height = top;
      entity = e;
    }
  }
  return { height, entity };
}

export function checkCollisions(entities, player, distance) {
  const result = { collected: [], powers: [], crashed: false, hit: null, ice: null, vault: null };

  for (const e of entities) {
    if (e.collected) continue;
    const dz = Math.abs(e.wz - distance - C.PLAYER_Z);
    const dx = Math.abs(player.x - (e.x ?? e.lane * C.LANE_WIDTH)); // magnet-pulled gems have x

    if (e.kind === 'gem' || e.kind === 'power') {
      const inReach =
        dz < GEM_REACH_Z &&
        dx < GEM_REACH_X &&
        e.y > player.y - GEM_REACH_Y &&
        e.y < player.y + player.height + GEM_REACH_Y;
      if (inReach) {
        e.collected = true;
        (e.kind === 'gem' ? result.collected : result.powers).push(e);
      }
      continue;
    }

    if (dz < e.depth / 2 + Z_MARGIN && dx < e.width / 2 + X_MARGIN) {
      const pass = C.OBSTACLES[e.kind]?.pass;
      if (pass === 'jump' && player.y > e.height - 0.1) continue; // jumped over
      if (pass === 'ice') {
        if (player.y < 0.15) result.ice = e; // jumping clears it
        continue;
      }
      const top = roofAt(e, distance);
      if (player.y >= top - 0.05) continue; // above it, or running on its roof
      if (pass === 'dodge' && player.y > 0.05 && player.y + C.VAULT_REACH >= top) {
        result.vault = e; // airborne and high enough: climb onto the roof
        continue;
      }
      if (pass === 'slide' && player.y + player.height < C.BEAM_CLEARANCE) continue; // slid under
      result.crashed = true;
      result.hit = e;
      break;
    }
  }

  return result;
}

/**
 * Finds trailers that have just passed the player in the next lane.
 * Each trailer is checked once (flagged with `passedPlayer`).
 *
 * @returns {object[]} trailers that count as close calls this frame
 */
export function checkCloseCalls(entities, player, distance) {
  const closeCalls = [];
  for (const e of entities) {
    if (C.OBSTACLES[e.kind]?.pass !== 'dodge' || e.passedPlayer) continue;
    const backZ = e.wz + e.depth / 2 - distance;
    if (backZ > C.PLAYER_Z - Z_MARGIN) continue; // not fully past yet
    e.passedPlayer = true;
    if (Math.abs(player.x - e.lane * C.LANE_WIDTH) < C.CLOSE_CALL_RANGE) closeCalls.push(e);
  }
  return closeCalls;
}
