import { describe, it, expect } from 'vitest';
import { insertRun, sanitizeRuns } from '../src/systems/leaderboard.js';

const run = (score, at = score) => ({ score, distance: score * 2, gems: 1, at });

describe('insertRun', () => {
  it('adds the first run at rank 0', () => {
    const r = run(100);
    expect(insertRun([], r)).toEqual({ list: [r], rank: 0 });
  });

  it('keeps runs sorted, best first', () => {
    const { list, rank } = insertRun([run(300), run(100)], run(200));
    expect(list.map((x) => x.score)).toEqual([300, 200, 100]);
    expect(rank).toBe(1);
  });

  it('keeps only the top N', () => {
    const list = [run(500), run(400), run(300), run(200), run(100)];
    const result = insertRun(list, run(350), 5);
    expect(result.list.map((x) => x.score)).toEqual([500, 400, 350, 300, 200]);
    expect(result.rank).toBe(2);
  });

  it('returns rank -1 when the run does not place', () => {
    const list = [run(500), run(400), run(300), run(200), run(100)];
    expect(insertRun(list, run(50), 5).rank).toBe(-1);
  });

  it('puts a tied run below the older one', () => {
    const older = run(100, 1);
    const newer = run(100, 2);
    expect(insertRun([older], newer).rank).toBe(1);
  });
});

describe('sanitizeRuns', () => {
  it('returns an empty list for bad data', () => {
    expect(sanitizeRuns(null)).toEqual([]);
    expect(sanitizeRuns('oops')).toEqual([]);
    expect(sanitizeRuns({})).toEqual([]);
  });

  it('drops malformed entries and extra fields', () => {
    const good = run(100);
    const result = sanitizeRuns([good, { score: 'x' }, null, { ...run(50), html: '<b>' }]);
    expect(result).toEqual([good, run(50)]);
  });

  it('sorts and trims to the leaderboard size', () => {
    const result = sanitizeRuns([run(1), run(6), run(3), run(5), run(2), run(4)]);
    expect(result.map((x) => x.score)).toEqual([6, 5, 4, 3, 2]);
  });
});
