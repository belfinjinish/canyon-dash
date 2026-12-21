import { describe, it, expect } from 'vitest';
import { checkCollisions, checkCloseCalls } from '../src/systems/collision.js';
import { createObstacle } from '../src/objects/obstacles.js';
import { createGem } from '../src/objects/gem.js';
import { CONFIG as C } from '../src/config.js';

const DISTANCE = 100;
const AT_PLAYER = DISTANCE + C.PLAYER_Z; // world z level with the player

const standing = (lane = 0) => ({ x: lane * C.LANE_WIDTH, y: 0, height: C.PLAYER_HEIGHT });
const jumping = (lane = 0) => ({ x: lane * C.LANE_WIDTH, y: 1.5, height: C.PLAYER_HEIGHT });
const sliding = (lane = 0) => ({ x: lane * C.LANE_WIDTH, y: 0, height: C.SLIDE_HEIGHT });

const hit = (entity, player) => checkCollisions([entity], player, DISTANCE).crashed;

describe('checkCollisions', () => {
  describe('boulder', () => {
    const rock = () => createObstacle('rock', 0, AT_PLAYER);
    it('crashes a standing player', () => expect(hit(rock(), standing())).toBe(true));
    it('is cleared by jumping', () => expect(hit(rock(), jumping())).toBe(false));
    it('crashes a sliding player', () => expect(hit(rock(), sliding())).toBe(true));
  });

  describe('beam', () => {
    const beam = () => createObstacle('beam', 0, AT_PLAYER);
    it('crashes a standing player', () => expect(hit(beam(), standing())).toBe(true));
    it('crashes a jumping player', () => expect(hit(beam(), jumping())).toBe(true));
    it('is cleared by sliding', () => expect(hit(beam(), sliding())).toBe(false));
  });

  describe('wagon', () => {
    const cart = () => createObstacle('cart', 0, AT_PLAYER);
    it('crashes when standing, sliding or only just off the ground', () => {
      expect(hit(cart(), standing())).toBe(true);
      expect(hit(cart(), sliding())).toBe(true);
      const low = standing();
      low.y = 0.5; // 2.1 below the roof: too low to pull up
      expect(hit(cart(), low)).toBe(true);
    });

    it('a high enough jump climbs onto the roof instead', () => {
      const p = jumping();
      p.y = 1.2;
      const result = checkCollisions([cart()], p, DISTANCE);
      expect(result.crashed).toBe(false);
      expect(result.vault).not.toBeNull();
    });
  });

  it('ignores obstacles in other lanes', () => {
    expect(hit(createObstacle('cart', 1, AT_PLAYER), standing(-1))).toBe(false);
  });

  it('ignores obstacles far ahead', () => {
    expect(hit(createObstacle('cart', 0, AT_PLAYER + 20), standing())).toBe(false);
  });

  describe('gems', () => {
    it('collects a gem in reach and flags it', () => {
      const gem = createGem(0, AT_PLAYER, 0.7);
      const result = checkCollisions([gem], standing(), DISTANCE);
      expect(result.collected).toEqual([gem]);
      expect(gem.collected).toBe(true);
      expect(result.crashed).toBe(false);
    });

    it('does not collect a gem twice', () => {
      const gem = createGem(0, AT_PLAYER, 0.7);
      checkCollisions([gem], standing(), DISTANCE);
      expect(checkCollisions([gem], standing(), DISTANCE).collected).toHaveLength(0);
    });

    it('needs a jump to reach a high gem', () => {
      const high = () => createGem(0, AT_PLAYER, 3.2);
      expect(checkCollisions([high()], standing(), DISTANCE).collected).toHaveLength(0);
      expect(checkCollisions([high()], jumping(), DISTANCE).collected).toHaveLength(1);
    });
  });
});

describe('checkCloseCalls', () => {
  // A trailer whose back end has just passed the player
  const passedTrailer = (lane) => createObstacle('cart', lane, AT_PLAYER - C.OBSTACLES.cart.depth / 2 - 0.5);

  it('counts a trailer passed in the next lane', () => {
    expect(checkCloseCalls([passedTrailer(1)], standing(0), DISTANCE)).toHaveLength(1);
  });

  it('ignores a trailer two lanes away', () => {
    expect(checkCloseCalls([passedTrailer(1)], standing(-1), DISTANCE)).toHaveLength(0);
  });

  it('waits until the trailer is fully past', () => {
    const alongside = createObstacle('cart', 1, AT_PLAYER);
    expect(checkCloseCalls([alongside], standing(0), DISTANCE)).toHaveLength(0);
  });

  it('counts each trailer only once', () => {
    const trailer = passedTrailer(1);
    checkCloseCalls([trailer], standing(0), DISTANCE);
    expect(checkCloseCalls([trailer], standing(0), DISTANCE)).toHaveLength(0);
  });

  it('ignores other obstacle types', () => {
    const rock = createObstacle('rock', 1, AT_PLAYER - 3);
    expect(checkCloseCalls([rock], standing(0), DISTANCE)).toHaveLength(0);
  });
});
