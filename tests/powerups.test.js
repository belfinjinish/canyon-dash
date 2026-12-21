import { describe, expect, it } from 'vitest';
import { PowerUps, POWER_KINDS } from '../src/systems/PowerUps.js';
import { ScoreKeeper } from '../src/systems/ScoreKeeper.js';
import { checkCollisions } from '../src/systems/collision.js';
import { createPower } from '../src/objects/powerup.js';
import { createObstacle } from '../src/objects/obstacles.js';
import { Spawner } from '../src/systems/Spawner.js';
import { Player } from '../src/objects/Player.js';
import { CONFIG as C } from '../src/config.js';

describe('PowerUps', () => {
  it('activates, counts down and reports what ended', () => {
    const p = new PowerUps({ magnet: 2, shield: 5, double: 2, jump: 2 });
    p.activate('magnet');
    expect(p.has('magnet')).toBe(true);
    expect(p.update(1)).toEqual([]);
    expect(p.active[0].progress).toBeCloseTo(0.5);
    expect(p.update(1.1)).toEqual(['magnet']);
    expect(p.has('magnet')).toBe(false);
  });

  it('refreshes the timer when picked up again', () => {
    const p = new PowerUps({ magnet: 2, shield: 5, double: 2, jump: 2 });
    p.activate('double');
    p.update(1.5);
    p.activate('double');
    expect(p.active[0].progress).toBe(1);
  });

  it('shield absorbs one crash, then gives a moment of grace', () => {
    const p = new PowerUps();
    expect(p.absorbHit()).toBe(false);
    p.activate('shield');
    expect(p.absorbHit()).toBe(true);
    expect(p.has('shield')).toBe(false);
    expect(p.invulnerable).toBe(true);
    p.update(C.SHIELD_GRACE + 0.01);
    expect(p.invulnerable).toBe(false);
    expect(p.absorbHit()).toBe(false);
  });

  it('ignores unknown kinds', () => {
    const p = new PowerUps();
    p.activate('__proto__');
    expect(p.active).toEqual([]);
  });
});

describe('power-up effects', () => {
  it('double points doubles every source of points', () => {
    const plain = new ScoreKeeper();
    const boosted = new ScoreKeeper();
    boosted.boost = 2;
    for (const s of [plain, boosted]) {
      s.addDistance(10);
      s.collectGem();
      s.closeCall();
    }
    expect(boosted.points).toBeCloseTo(plain.points * 2);
  });

  it('spring shoes jump higher', () => {
    const normal = new Player();
    const sprung = new Player();
    sprung.jumpBoost = C.JUMP_BOOST;
    normal.jump();
    sprung.jump();
    expect(sprung.vy).toBeGreaterThan(normal.vy);
  });

  it('collisions report collected power-ups and the obstacle that was hit', () => {
    const player = new Player();
    const power = createPower('magnet', 0, C.PLAYER_Z);
    const rock = createObstacle('cart', 0, C.PLAYER_Z);
    const result = checkCollisions([power, rock], player, 0);
    expect(result.powers).toEqual([power]);
    expect(result.crashed).toBe(true);
    expect(result.hit).toBe(rock);
  });

  it('magnet-pulled crystals are collected where they are, not in their lane', () => {
    const player = new Player();
    const gem = { kind: 'gem', lane: 1, x: 0, wz: C.PLAYER_Z, y: 0.7 };
    expect(checkCollisions([gem], player, 0).collected).toEqual([gem]);
  });

  it('spawns every kind of power-up, only in open lanes', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const spawner = new Spawner(random);
    spawner.spawnAhead(0, 0, C.START_SPEED);
    for (let d = 0; d < 20000; d += 40) spawner.spawnAhead(d, 60, C.START_SPEED);
    const powers = spawner.entities.filter((e) => e.kind === 'power');
    expect(new Set(powers.map((p) => p.power))).toEqual(new Set(POWER_KINDS));
    for (const p of powers) {
      const blocked = spawner.entities.some((e) => e.kind !== 'gem' && e.kind !== 'power' && e.wz === p.wz && e.lane === p.lane);
      expect(blocked).toBe(false);
      expect(p.wz).toBeGreaterThan(C.POWER_FIRST_AT);
    }
  });
});

describe('revive protection', () => {
  it('protects for a while without a shield, never shortening existing grace', () => {
    const p = new PowerUps();
    p.protect(2);
    expect(p.invulnerable).toBe(true);
    expect(p.has('shield')).toBe(false);
    p.protect(0.5);
    p.update(1.5);
    expect(p.invulnerable).toBe(true);
    p.update(0.6);
    expect(p.invulnerable).toBe(false);
  });
});
