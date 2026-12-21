import { describe, it, expect, beforeEach } from 'vitest';
import { ScoreKeeper, multiplierFor } from '../src/systems/ScoreKeeper.js';
import { CONFIG as C } from '../src/config.js';

describe('multiplierFor', () => {
  it('starts at ×1 and steps up every COMBO_STEP crystals', () => {
    expect(multiplierFor(0)).toBe(1);
    expect(multiplierFor(C.COMBO_STEP - 1)).toBe(1);
    expect(multiplierFor(C.COMBO_STEP)).toBe(2);
    expect(multiplierFor(C.COMBO_STEP * 2)).toBe(3);
  });

  it('is capped at MAX_MULTIPLIER', () => {
    expect(multiplierFor(1000)).toBe(C.MAX_MULTIPLIER);
  });
});

describe('ScoreKeeper', () => {
  let score;
  beforeEach(() => {
    score = new ScoreKeeper();
  });

  it('scores distance at ×1 with no combo', () => {
    score.addDistance(100);
    expect(score.score).toBe(Math.floor(100 * C.SCORE_PER_UNIT));
  });

  it('awards crystal points and builds a combo', () => {
    const result = score.collectGem();
    expect(result.points).toBe(C.SCORE_PER_GEM);
    expect(score.gems).toBe(1);
    expect(score.combo).toBe(1);
    expect(score.comboProgress).toBe(1);
  });

  it('levels up the multiplier on the right crystal', () => {
    for (let i = 1; i < C.COMBO_STEP; i++) expect(score.collectGem().levelUp).toBe(false);
    const result = score.collectGem();
    expect(result.levelUp).toBe(true);
    expect(result.multiplier).toBe(2);
    expect(result.points).toBe(C.SCORE_PER_GEM * 2);
  });

  it('multiplies distance points too', () => {
    for (let i = 0; i < C.COMBO_STEP; i++) score.collectGem();
    const before = score.points;
    score.addDistance(10);
    expect(score.points - before).toBeCloseTo(10 * C.SCORE_PER_UNIT * 2);
  });

  it('ends the combo when the timer runs out, but keeps the best combo', () => {
    for (let i = 0; i < 7; i++) score.collectGem();
    score.update(C.COMBO_WINDOW / 2);
    expect(score.combo).toBe(7);
    score.update(C.COMBO_WINDOW);
    expect(score.combo).toBe(0);
    expect(score.multiplier).toBe(1);
    expect(score.bestCombo).toBe(7);
  });

  it('refills the combo timer on every crystal', () => {
    score.collectGem();
    score.update(C.COMBO_WINDOW * 0.9);
    score.collectGem();
    score.update(C.COMBO_WINDOW * 0.9);
    expect(score.combo).toBe(2);
  });

  it('awards multiplied close-call bonuses', () => {
    expect(score.closeCall()).toBe(C.CLOSE_CALL_POINTS);
    for (let i = 0; i < C.COMBO_STEP; i++) score.collectGem();
    expect(score.closeCall()).toBe(C.CLOSE_CALL_POINTS * 2);
    expect(score.closeCalls).toBe(2);
  });

  it('resets everything for a new run', () => {
    score.collectGem();
    score.closeCall();
    score.reset();
    expect(score.score).toBe(0);
    expect(score.combo).toBe(0);
    expect(score.bestCombo).toBe(0);
    expect(score.closeCalls).toBe(0);
  });
});
