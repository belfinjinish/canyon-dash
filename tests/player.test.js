import { describe, it, expect, beforeEach } from 'vitest';
import { Player, footAt, slideBlend, stepsPerSecond } from '../src/objects/Player.js';
import { CONFIG as C } from '../src/config.js';

/** Steps the player's physics in small frames for `seconds`. */
function simulate(player, seconds, dt = 1 / 60) {
  let landed = false;
  for (let t = 0; t < seconds; t += dt) landed = player.update(dt) || landed;
  return landed;
}

describe('Player', () => {
  let player;
  beforeEach(() => {
    player = new Player();
  });

  describe('lanes', () => {
    it('starts in the middle lane', () => {
      expect(player.lane).toBe(0);
    });

    it('moves left and right', () => {
      expect(player.moveLane(-1)).toBe(true);
      expect(player.lane).toBe(-1);
      expect(player.moveLane(1)).toBe(true);
      expect(player.lane).toBe(0);
    });

    it('cannot move past the outer lanes', () => {
      player.moveLane(1);
      expect(player.moveLane(1)).toBe(false);
      expect(player.lane).toBe(1);
    });

    it('eases toward the lane position', () => {
      player.moveLane(1);
      simulate(player, 0.5);
      expect(player.x).toBeCloseTo(C.LANE_WIDTH, 2);
    });
  });

  describe('jumping', () => {
    it('jumps from the ground and lands again', () => {
      expect(player.jump()).toBe(true);
      simulate(player, 0.2);
      expect(player.y).toBeGreaterThan(1);
      expect(simulate(player, 1)).toBe(true);
      expect(player.y).toBe(0);
    });

    it('cannot double-jump', () => {
      player.jump();
      simulate(player, 0.1);
      expect(player.jump()).toBe(false);
    });

    it('rises high enough to clear a boulder', () => {
      player.jump();
      let peak = 0;
      for (let i = 0; i < 60; i++) {
        player.update(1 / 60);
        peak = Math.max(peak, player.y);
      }
      expect(peak).toBeGreaterThan(C.OBSTACLES.rock.height);
    });
  });

  describe('sliding', () => {
    it('slides on the ground with a shorter hitbox', () => {
      expect(player.duck()).toBe(true);
      expect(player.isSliding).toBe(true);
      expect(player.height).toBe(C.SLIDE_HEIGHT);
      expect(player.height).toBeLessThan(C.BEAM_CLEARANCE);
    });

    it('stops sliding after the slide duration', () => {
      player.duck();
      simulate(player, C.SLIDE_DURATION + 0.05);
      expect(player.isSliding).toBe(false);
      expect(player.height).toBe(C.PLAYER_HEIGHT);
    });

    it('fast-falls in the air and slides on landing', () => {
      player.jump();
      simulate(player, 0.1);
      expect(player.duck()).toBe(false);
      expect(player.vy).toBe(C.FAST_FALL_VELOCITY);
      simulate(player, 0.3);
      expect(player.onGround).toBe(true);
      expect(player.isSliding).toBe(true);
    });
  });
});

describe('running gait', () => {
  it('runs faster strides at higher speed', () => {
    expect(stepsPerSecond(36)).toBeGreaterThan(stepsPerSecond(14));
    expect(stepsPerSecond(14)).toBeGreaterThan(2.5);
    expect(stepsPerSecond(36)).toBeLessThan(4);
  });

  it('keeps the foot on the ground during stance and lifts it in swing', () => {
    expect(footAt(0.1).height).toBe(0);
    expect(footAt(0.3).height).toBe(0);
    expect(footAt(0.6).height).toBeGreaterThan(0.3);
    // swing ends where stance begins, so the foot doesn't jump
    expect(footAt(0.9999).depth).toBeCloseTo(footAt(0).depth, 2);
    expect(footAt(0.9999).height).toBeLessThan(0.01);
  });

  it('advances the stride and wraps around', () => {
    const p = new Player();
    for (let i = 0; i < 600; i++) p.advanceStride(1 / 60, 20);
    expect(p.stride).toBeGreaterThanOrEqual(0);
    expect(p.stride).toBeLessThan(1);
  });
});

describe('slide animation', () => {
  it('eases into the slide, holds it, then eases back up', () => {
    const d = C.SLIDE_DURATION;
    expect(slideBlend(d)).toBe(0); // just pressed
    expect(slideBlend(d - 0.06)).toBeGreaterThan(0);
    expect(slideBlend(d - 0.06)).toBeLessThan(1);
    expect(slideBlend(d / 2)).toBe(1); // fully down mid-slide
    expect(slideBlend(0.05)).toBeLessThan(1); // getting up
    expect(slideBlend(0)).toBe(0);
  });
});

describe('slide side', () => {
  it('alternates the lean side on each slide', () => {
    const p = new Player();
    p.duck();
    const first = p.slideSide;
    p.update(C.SLIDE_DURATION + 0.1);
    p.duck();
    expect(p.slideSide).toBe(-first);
  });
});

describe('mission counters', () => {
  it('counts jumps and slides, and resets them', () => {
    const p = new Player();
    p.jump();
    p.update(2, 10); // land
    p.duck();
    expect([p.jumps, p.slides]).toEqual([1, 1]);
    p.reset();
    expect([p.jumps, p.slides]).toEqual([0, 0]);
  });
});
