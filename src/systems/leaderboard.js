import { CONFIG as C } from '../config.js';
import { isMapId } from '../maps.js';

/**
 * @typedef {{score: number, distance: number, gems: number, at: number, map?: string}} Run
 * `at` is the time the run ended, in milliseconds since 1970.
 * `map` is the map id (runs saved before maps existed have none).
 */

/**
 * Adds a run to a top-N list, highest score first.
 * Ties keep the older run ahead.
 * @returns {{list: Run[], rank: number}} rank is 0-based, or -1 if the run didn't place
 */
export function insertRun(list, run, size = C.LEADERBOARD_SIZE) {
  const next = [...list, run].sort((a, b) => b.score - a.score).slice(0, size);
  return { list: next, rank: next.indexOf(run) };
}

/** Keeps only well-formed runs, so bad saved data can't break the screen. */
export function sanitizeRuns(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (r) =>
        r &&
        Number.isFinite(r.score) &&
        Number.isFinite(r.distance) &&
        Number.isFinite(r.gems) &&
        Number.isFinite(r.at),
    )
    .map(({ score, distance, gems, at, map }) =>
      isMapId(map) ? { score, distance, gems, at, map } : { score, distance, gems, at },
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, C.LEADERBOARD_SIZE);
}
