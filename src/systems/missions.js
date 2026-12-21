/**
 * Daily missions: three goals a day, the same for everyone on the same date,
 * each paying bonus points once. Progress carries across runs until midnight.
 *
 * A mission reads one stat from a run:
 *   - "total" missions add the stat up over every run of the day;
 *   - "best" missions need it in a single run (score, multiplier).
 * A mission with a map only counts runs on that map.
 */
import { MAPS } from '../maps.js';

export const MISSIONS_PER_DAY = 3;

/** Every mission that can come up. `group` keeps one day's three different. */
export const MISSION_POOL = Object.freeze([
  { id: 'gems-60', group: 'gems', stat: 'gems', mode: 'total', target: 60, reward: 1000, text: 'Collect 60 crystals' },
  { id: 'gems-150', group: 'gems', stat: 'gems', mode: 'total', target: 150, reward: 2500, text: 'Collect 150 crystals' },
  { id: 'dist-2000', group: 'distance', stat: 'distance', mode: 'total', target: 2000, reward: 1000, text: 'Run 2,000 m' },
  { id: 'dist-5000', group: 'distance', stat: 'distance', mode: 'total', target: 5000, reward: 2500, text: 'Run 5,000 m' },
  { id: 'slides-15', group: 'moves', stat: 'slides', mode: 'total', target: 15, reward: 1000, text: 'Slide 15 times' },
  { id: 'jumps-20', group: 'moves', stat: 'jumps', mode: 'total', target: 20, reward: 1000, text: 'Jump 20 times' },
  { id: 'close-5', group: 'close', stat: 'closeCalls', mode: 'total', target: 5, reward: 1500, text: 'Get 5 close calls' },
  { id: 'powers-3', group: 'powers', stat: 'powers', mode: 'total', target: 3, reward: 1500, text: 'Pick up 3 power-ups' },
  { id: 'score-800', group: 'score', stat: 'score', mode: 'best', target: 800, reward: 1500, text: 'Score 800 in one run' },
  { id: 'score-1500', group: 'score', stat: 'score', mode: 'best', target: 1500, reward: 3000, text: 'Score 1,500 in one run' },
  { id: 'mult-3', group: 'combo', stat: 'multiplier', mode: 'best', target: 3, reward: 1500, text: 'Reach a ×3 multiplier' },
  { id: 'mult-5', group: 'combo', stat: 'multiplier', mode: 'best', target: 5, reward: 3000, text: 'Reach a ×5 multiplier' },
  ...MAPS.map((map) => ({
    id: `map-${map.id}`,
    group: 'map',
    stat: 'distance',
    mode: 'total',
    map: map.id,
    target: 1000,
    reward: 2000,
    text: `Run 1,000 m on ${map.name}`,
  })),
]);

/** Local calendar date as YYYY-MM-DD: missions change at the player's midnight. */
export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Milliseconds until the next local midnight. */
export function msUntilTomorrow(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next - now;
}

/** Small seeded generator (mulberry32) so a date always gives the same missions. */
function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day's missions: three from different groups. */
export function missionsForDay(day) {
  const random = seeded(day);
  const pool = [...MISSION_POOL];
  const picked = [];
  while (picked.length < MISSIONS_PER_DAY && pool.length) {
    const [m] = pool.splice(Math.floor(random() * pool.length), 1);
    if (!picked.some((p) => p.group === m.group)) picked.push(m);
  }
  return picked;
}

/** What one run contributes to a mission. */
export function runValue(mission, run) {
  if (mission.map && run.map !== mission.map) return 0;
  return Math.max(0, Math.floor(Number(run[mission.stat]) || 0));
}

/** Progress after adding a run to what was saved, capped at the target. */
export function combine(mission, saved, run) {
  const value = runValue(mission, run);
  const total = mission.mode === 'best' ? Math.max(saved, value) : saved + value;
  return Math.min(mission.target, total);
}

/**
 * The player's missions for one day and their saved progress.
 * Saved data from another day (or tampered data) starts fresh.
 */
export class MissionBook {
  constructor(data = {}, today = dayKey()) {
    this.day = today;
    this.missions = missionsForDay(today);
    this.progress = {};
    this.done = new Set();
    if (data?.day !== today) return;
    for (const m of this.missions) {
      const p = Number(data.progress?.[m.id]);
      if (Number.isFinite(p) && p > 0) this.progress[m.id] = Math.min(m.target, Math.floor(p));
      if (Array.isArray(data.done) && data.done.includes(m.id)) this.done.add(m.id);
    }
  }

  /** Missions with their progress, counting a run still in progress. */
  view(run = null) {
    return this.missions.map((m) => {
      const saved = this.progress[m.id] ?? 0;
      const progress = run && !this.done.has(m.id) ? combine(m, saved, run) : saved;
      const done = this.done.has(m.id) || progress >= m.target;
      return { ...m, progress: done ? m.target : progress, done };
    });
  }

  /** Missions this run would complete, without saving anything. */
  completedBy(run) {
    return this.view(run).filter((m) => m.done && !this.done.has(m.id));
  }

  /**
   * Adds a finished run to the day's progress.
   * @returns {{completed: object[], reward: number}} missions finished by this run
   */
  record(run) {
    const completed = [];
    for (const m of this.missions) {
      if (this.done.has(m.id)) continue;
      this.progress[m.id] = combine(m, this.progress[m.id] ?? 0, run);
      if (this.progress[m.id] >= m.target) {
        this.done.add(m.id);
        completed.push(m);
      }
    }
    return { completed, reward: completed.reduce((sum, m) => sum + m.reward, 0) };
  }

  get allDone() {
    return this.missions.every((m) => this.done.has(m.id));
  }

  toJSON() {
    return { day: this.day, progress: { ...this.progress }, done: [...this.done] };
  }
}
