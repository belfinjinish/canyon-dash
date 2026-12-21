import { CONFIG as C } from '../config.js';

/** Every power-up, with its HUD label and colour. */
export const POWER_INFO = Object.freeze({
  magnet: { name: 'Magnet', short: 'Magnet', color: '#ff4f6d' },
  shield: { name: 'Shield', short: 'Shield', color: '#4fb0ff' },
  double: { name: 'Double Points', short: '2× Points', color: '#ffd27a' },
  jump: { name: 'Spring Shoes', short: 'Spring', color: '#39ff88' },
});

export const POWER_KINDS = Object.freeze(Object.keys(POWER_INFO));

/**
 * Timers for active power-ups. Picking one up again refreshes its timer.
 * The shield lasts until it absorbs a crash (or its timer runs out), then
 * gives a moment of grace so the runner can't be hit twice by the same row.
 */
export class PowerUps {
  constructor(durations = C.POWER_DURATIONS) {
    this.durations = durations;
    this.reset();
  }

  reset() {
    this.timers = {};
    this.grace = 0;
  }

  activate(kind) {
    if (!Object.hasOwn(POWER_INFO, kind)) return;
    this.timers[kind] = this.durations[kind];
  }

  has(kind) {
    return (this.timers[kind] ?? 0) > 0;
  }

  /** @returns {string[]} power-ups that ran out this frame */
  update(dt) {
    const ended = [];
    for (const kind of Object.keys(this.timers)) {
      this.timers[kind] -= dt;
      if (this.timers[kind] <= 0) {
        delete this.timers[kind];
        ended.push(kind);
      }
    }
    this.grace = Math.max(0, this.grace - dt);
    return ended;
  }

  /** Uses up the shield to survive a crash. @returns {boolean} true if absorbed */
  absorbHit() {
    if (!this.has('shield')) return false;
    delete this.timers.shield;
    this.grace = C.SHIELD_GRACE;
    return true;
  }

  /** A moment of protection without a shield (after a revive). */
  protect(seconds) {
    this.grace = Math.max(this.grace, seconds);
  }

  get invulnerable() {
    return this.grace > 0;
  }

  /** Active power-ups with time left (0..1), in a stable order, for the HUD. */
  get active() {
    return POWER_KINDS.filter((k) => this.has(k)).map((kind) => ({
      kind,
      progress: this.timers[kind] / this.durations[kind],
    }));
  }
}
