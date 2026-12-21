import { describe, expect, it } from 'vitest';
import {
  MissionBook,
  MISSION_POOL,
  MISSIONS_PER_DAY,
  combine,
  dayKey,
  missionsForDay,
  msUntilTomorrow,
  runValue,
} from '../src/systems/missions.js';

const DAY = '2026-12-21';
const run = (stats = {}) => ({ map: 'canyon', score: 0, gems: 0, distance: 0, closeCalls: 0, slides: 0, jumps: 0, powers: 0, multiplier: 1, ...stats });
// A run that finishes every mission that could come up
const BIG_RUN = run({ score: 1e6, gems: 1e6, distance: 1e6, closeCalls: 99, slides: 99, jumps: 99, powers: 99, multiplier: 5 });

describe('daily mission pick', () => {
  it('is the same for the same day and different groups', () => {
    const a = missionsForDay(DAY);
    expect(a).toEqual(missionsForDay(DAY));
    expect(a).toHaveLength(MISSIONS_PER_DAY);
    expect(new Set(a.map((m) => m.group)).size).toBe(MISSIONS_PER_DAY);
  });

  it('changes from day to day and uses the whole pool over time', () => {
    const seen = new Set();
    const sets = new Set();
    for (let d = 1; d <= 60; d++) {
      const day = `2027-${String(Math.ceil(d / 28)).padStart(2, '0')}-${String(((d - 1) % 28) + 1).padStart(2, '0')}`;
      const ids = missionsForDay(day).map((m) => m.id);
      ids.forEach((id) => seen.add(id));
      sets.add(ids.join());
    }
    expect(sets.size).toBeGreaterThan(40);
    expect(seen.size).toBe(MISSION_POOL.length);
  });

  it('formats the local date and counts down to midnight', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(msUntilTomorrow(new Date(2026, 0, 5, 23, 0))).toBe(3600_000);
  });
});

describe('mission progress', () => {
  const total = { stat: 'gems', mode: 'total', target: 60 };
  const best = { stat: 'score', mode: 'best', target: 800 };
  const onFrost = { stat: 'distance', mode: 'total', target: 1000, map: 'frost' };

  it('adds totals, keeps the best single run, caps at the target', () => {
    expect(combine(total, 20, run({ gems: 25 }))).toBe(45);
    expect(combine(total, 50, run({ gems: 25 }))).toBe(60);
    expect(combine(best, 500, run({ score: 300 }))).toBe(500);
    expect(combine(best, 500, run({ score: 700 }))).toBe(700);
  });

  it('map missions only count runs on that map', () => {
    expect(runValue(onFrost, run({ distance: 400 }))).toBe(0);
    expect(runValue(onFrost, run({ distance: 400.7, map: 'frost' }))).toBe(400);
  });
});

describe('MissionBook', () => {
  it('records runs, pays each reward once', () => {
    const book = new MissionBook({}, DAY);
    const first = book.record(BIG_RUN);
    expect(first.completed).toHaveLength(MISSIONS_PER_DAY);
    expect(first.reward).toBe(book.missions.reduce((s, m) => s + m.reward, 0));
    expect(book.allDone).toBe(true);
    expect(book.record(BIG_RUN)).toEqual({ completed: [], reward: 0 });
  });

  it('shows a run in progress without saving it', () => {
    const book = new MissionBook({}, DAY);
    expect(book.completedBy(BIG_RUN)).toHaveLength(MISSIONS_PER_DAY);
    expect(book.view().every((m) => m.progress === 0 && !m.done)).toBe(true);
  });

  it('keeps progress through a save on the same day, starts fresh the next day', () => {
    const book = new MissionBook({}, DAY);
    book.record(run({ gems: 10, distance: 300, slides: 3, jumps: 4, score: 200, closeCalls: 1, powers: 1, multiplier: 2 }));
    const saved = JSON.parse(JSON.stringify(book));
    expect(new MissionBook(saved, DAY).view()).toEqual(book.view());
    expect(new MissionBook(saved, '2026-12-22').view().every((m) => m.progress === 0)).toBe(true);
  });

  it('ignores tampered saves', () => {
    const [m] = missionsForDay(DAY);
    const book = new MissionBook({ day: DAY, progress: { [m.id]: 1e9, other: 5 }, done: 'nope' }, DAY);
    expect(book.view()[0].progress).toBe(m.target);
    expect(new MissionBook({ day: DAY, progress: { [m.id]: 'x' } }, DAY).view()[0].progress).toBe(0);
    expect(new MissionBook(null, DAY).missions).toHaveLength(MISSIONS_PER_DAY);
  });
});
