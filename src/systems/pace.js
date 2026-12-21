import { CONFIG as C } from '../config.js';

/**
 * Running speed for the distance covered: starts slow and rises a little
 * with every metre, capped at MAX_SPEED. Distance (not score) drives it, so
 * a crystal streak or multiplier never makes the game suddenly faster.
 * @param {number} distance metres run so far
 */
export function speedForDistance(distance) {
  return Math.min(C.MAX_SPEED, C.START_SPEED + Math.max(0, distance) * C.SPEED_PER_METRE);
}
