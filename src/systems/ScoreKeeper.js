import { CONFIG as C } from '../config.js';

/** Multiplier for a combo length: ×1 at 0–4 crystals, ×2 at 5–9, ... up to the cap. */
export function multiplierFor(combo) {
  return Math.min(C.MAX_MULTIPLIER, 1 + Math.floor(combo / C.COMBO_STEP));
}

/**
 * Tracks the score for one run.
 *
 * Crystals build a combo. Each crystal refills a short timer; if the timer
 * runs out before the next crystal, the combo (and multiplier) resets.
 * The multiplier applies to every source of points: distance, crystals
 * and close calls.
 */
export class ScoreKeeper {
  constructor() {
    this.reset();
  }

  reset() {
    this.points = 0;
    this.gems = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.closeCalls = 0;
    this.boost = 1; // 2 while the double points power-up is active
  }

  get score() {
    return Math.floor(this.points);
  }

  get multiplier() {
    return multiplierFor(this.combo);
  }

  /** Time left on the combo, 0..1, for the HUD bar. */
  get comboProgress() {
    return this.comboTimer / C.COMBO_WINDOW;
  }

  /** Runs the combo timer down; the combo ends when it hits zero. */
  update(dt) {
    if (this.comboTimer <= 0) return;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.comboTimer = 0;
      this.combo = 0;
    }
  }

  addDistance(units) {
    this.points += units * C.SCORE_PER_UNIT * this.multiplier * this.boost;
  }

  /** @returns {{points: number, multiplier: number, levelUp: boolean}} */
  collectGem() {
    const before = this.multiplier;
    this.gems++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboTimer = C.COMBO_WINDOW;
    const multiplier = this.multiplier;
    const points = C.SCORE_PER_GEM * multiplier * this.boost;
    this.points += points;
    return { points, multiplier, levelUp: multiplier > before };
  }

  /** @returns {number} points awarded */
  /** Climbing onto a trailer or truck roof. */
  rooftop() {
    const points = C.ROOFTOP_POINTS * this.multiplier * this.boost;
    this.points += points;
    return points;
  }

  closeCall() {
    this.closeCalls++;
    const points = C.CLOSE_CALL_POINTS * this.multiplier * this.boost;
    this.points += points;
    return points;
  }
}
