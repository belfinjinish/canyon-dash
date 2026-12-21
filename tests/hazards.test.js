import { describe, expect, it } from 'vitest';
import { Spawner } from '../src/systems/Spawner.js';
import { checkCollisions, checkCloseCalls } from '../src/systems/collision.js';
import { createObstacle } from '../src/objects/obstacles.js';
import { Player } from '../src/objects/Player.js';
import { MAPS } from '../src/maps.js';
import { CONFIG as C } from '../src/config.js';

const seeded = (seed = 11) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const OBSTACLE_KINDS = Object.keys(C.OBSTACLES);

/** Fills the road for a long stretch on a map and returns the entities. */
function road(hazard, speed = C.START_SPEED, length = 30000) {
  const spawner = new Spawner(seeded());
  spawner.setHazard(hazard);
  for (let d = 0; d < length; d += 40) spawner.spawnAhead(d, 60, speed);
  return spawner.entities.filter((e) => OBSTACLE_KINDS.includes(e.kind));
}

/** Obstacles grouped into rows by position. */
function rows(entities) {
  const byZ = new Map();
  for (const e of entities) byZ.set(e.wz, [...(byZ.get(e.wz) ?? []), e]);
  return [...byZ.entries()].sort((a, b) => a[0] - b[0]);
}

describe('map hazards', () => {
  it('every map has its own obstacle, and each one is defined', () => {
    const hazards = MAPS.map((m) => m.hazard);
    expect(new Set(hazards).size).toBe(MAPS.length);
    for (const h of hazards) expect(C.OBSTACLES[h]).toBeDefined();
  });

  it('a map only spawns its own hazard', () => {
    for (const map of MAPS) {
      const kinds = new Set(road(map.hazard).map((e) => e.kind));
      expect(kinds.has(map.hazard)).toBe(true);
      for (const other of MAPS) if (other !== map) expect(kinds.has(other.hazard)).toBe(false);
    }
    const plain = new Set(road(null).map((e) => e.kind));
    expect([...plain].sort()).toEqual(['beam', 'cart', 'rock']);
  });

  it('no row ever blocks all three lanes', () => {
    for (const map of MAPS) {
      for (const [, row] of rows(road(map.hazard))) {
        const blocked = row.filter((e) => C.OBSTACLES[e.kind].pass === 'dodge').length;
        expect(blocked).toBeLessThan(3);
      }
    }
  });

  it('trucks drive alone and always leave time to change lane', () => {
    for (const speed of [C.START_SPEED, 15, C.MAX_SPEED]) {
      const all = rows(road('truck', speed));
      let trucks = 0;
      all.forEach(([wz, row], i) => {
        if (!row.some((e) => e.kind === 'truck')) return;
        trucks++;
        expect(row).toHaveLength(1);
        if (i === 0) return;
        // Where the truck is when it reaches the runner, versus the row before it
        const travel = (C.TRUCK_TRIGGER * C.TRUCK_SPEED) / (speed + C.TRUCK_SPEED);
        const [prevZ, prev] = all[i - 1];
        const prevBack = prevZ + Math.max(...prev.map((e) => e.depth)) / 2;
        const space = wz - travel - C.OBSTACLES.truck.depth / 2 - prevBack;
        const seconds = space / (speed + C.TRUCK_SPEED);
        expect(seconds).toBeGreaterThan(0.5);
      });
      expect(trucks).toBeGreaterThan(20);
    }
  });
});

describe('getting past hazards', () => {
  const at = (kind, lane = 0) => createObstacle(kind, lane, C.PLAYER_Z);

  it('tumbleweeds are jumped, umbrellas slid under, trucks dodged', () => {
    const p = new Player();
    expect(checkCollisions([at('tumbleweed')], p, 0).crashed).toBe(true);
    p.y = 1.2;
    expect(checkCollisions([at('tumbleweed')], p, 0).crashed).toBe(false);

    const s = new Player();
    expect(checkCollisions([at('umbrella')], s, 0).crashed).toBe(true);
    s.startSlide();
    expect(checkCollisions([at('umbrella')], s, 0).crashed).toBe(false);

    const t = new Player();
    expect(checkCollisions([at('truck')], t, 0).crashed).toBe(true);
    expect(checkCollisions([at('truck', 1)], t, 0).crashed).toBe(false);
  });

  it('ice never crashes, but makes you skid unless you jump it', () => {
    const p = new Player();
    const result = checkCollisions([at('ice')], p, 0);
    expect(result.crashed).toBe(false);
    expect(result.ice).not.toBeNull();
    p.y = 0.5;
    expect(checkCollisions([at('ice')], p, 0).ice).toBeNull();
  });

  it('passing a truck in the next lane is a close call', () => {
    const p = new Player();
    const truck = createObstacle('truck', 1, C.PLAYER_Z - 3);
    expect(checkCloseCalls([truck], p, 0)).toEqual([truck]);
  });

  it('skidding delays steering until the skid ends', () => {
    const p = new Player();
    p.slip();
    expect(p.moveLane(1)).toBe(false);
    expect(p.lane).toBe(0);
    p.update(C.ICE_SLIP + 0.01);
    expect(p.lane).toBe(1);
    expect(p.moveLane(-1)).toBe(true);
  });
});
