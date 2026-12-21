import { describe, expect, it } from 'vitest';
import { checkCollisions, floorUnder, roofAt } from '../src/systems/collision.js';
import { createObstacle } from '../src/objects/obstacles.js';
import { Player } from '../src/objects/Player.js';
import { CONFIG as C } from '../src/config.js';

/** Steps the player's physics in small frames. */
function run(p, seconds, floorFn = () => ({ height: 0, entity: null })) {
  for (let t = 0; t < seconds; t += 1 / 120) {
    const f = floorFn(p);
    p.setFloor(f.height, f.entity);
    p.update(1 / 120);
  }
}

describe('rooftops', () => {
  const cart = createObstacle('cart', 0, C.PLAYER_Z);

  it('a truck cab is lower than its cargo box', () => {
    const truck = createObstacle('truck', 0, C.PLAYER_Z + 2.8); // front face 0.6 ahead: you meet the cab first
    expect(roofAt(truck, 0)).toBe(C.OBSTACLES.truck.cab.height);
    truck.wz = C.PLAYER_Z + 2.0; // runner 0.2 into the cab
    expect(roofAt(truck, 0)).toBe(C.OBSTACLES.truck.cab.height);
    truck.wz = C.PLAYER_Z; // runner halfway along: over the cargo box
    expect(roofAt(truck, 0)).toBe(C.OBSTACLES.truck.height);
  });

  it('a roof only counts as underfoot when you are up at it', () => {
    const p = new Player();
    expect(floorUnder([cart], p, 0).height).toBe(0); // beside it on the road: no
    p.y = cart.height;
    expect(floorUnder([cart], p, 0)).toEqual({ height: cart.height, entity: cart });
    p.lane = 1;
    p.x = C.LANE_WIDTH; // moved over to the next lane
    expect(floorUnder([cart], p, 0).height).toBe(0);
  });

  it('standing on a roof is not a crash, and barriers pass below you', () => {
    const p = new Player();
    p.y = cart.height;
    expect(checkCollisions([cart], p, 0).crashed).toBe(false);
    expect(checkCollisions([createObstacle('beam', 0, C.PLAYER_Z)], p, 0).crashed).toBe(false);
    expect(checkCollisions([createObstacle('umbrella', 0, C.PLAYER_Z)], p, 0).crashed).toBe(false);
  });

  it('vaulting pulls you up onto the roof, then you can run, jump and land on it', () => {
    const p = new Player();
    p.y = 1;
    expect(p.vault(cart.height)).toBe(true);
    const onCart = () => ({ height: cart.height, entity: cart });
    run(p, C.CLIMB_TIME + 0.05, onCart);
    expect(p.y).toBeCloseTo(cart.height);
    expect(p.onGround).toBe(true);
    expect(p.jump()).toBe(true);
    run(p, 0.2, onCart);
    expect(p.y).toBeGreaterThan(cart.height + 0.5);
    run(p, 1.5, onCart);
    expect(p.y).toBeCloseTo(cart.height); // landed back on the roof
  });

  it('you drop back to the road when the vehicle has gone', () => {
    const p = new Player();
    p.y = cart.height;
    p.setFloor(cart.height, cart);
    run(p, 1); // floor is now the road
    expect(p.y).toBe(0);
    expect(p.onGround).toBe(true);
  });

  it('rooftops score a bonus', async () => {
    const { ScoreKeeper } = await import('../src/systems/ScoreKeeper.js');
    const s = new ScoreKeeper();
    expect(s.rooftop()).toBe(C.ROOFTOP_POINTS);
  });
});

describe('jumping just after running off a roof', () => {
  it('still works for a moment, then not', () => {
    const p = new Player();
    p.y = 2.6;
    p.setFloor(2.6);
    p.update(1 / 60); // standing on the roof
    p.setFloor(0); // the trailer has passed
    p.update(0.05);
    expect(p.jump()).toBe(true);
    expect(p.vy).toBeGreaterThan(0);

    const late = new Player();
    late.y = 2.6;
    late.setFloor(2.6);
    late.update(1 / 60);
    late.setFloor(0);
    for (let i = 0; i < 20; i++) late.update(0.02); // 0.4 s of falling
    expect(late.jump()).toBe(false);
  });

  it('cannot double-jump in mid-air', () => {
    const p = new Player();
    expect(p.jump()).toBe(true);
    p.update(0.1);
    expect(p.jump()).toBe(false);
  });
});
