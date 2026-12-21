import { describe, it, expect } from 'vitest';
import { Spawner } from '../src/systems/Spawner.js';
import { CONFIG as C } from '../src/config.js';

/** Small deterministic random generator so failures are reproducible. */
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('Spawner', () => {
  it('fills the road up to the draw distance', () => {
    const spawner = new Spawner(seededRandom(1));
    spawner.spawnAhead(0, 0, C.START_SPEED);
    const obstacles = spawner.entities.filter((e) => e.kind !== 'gem');
    expect(obstacles.length).toBeGreaterThan(0);
    expect(spawner.nextRowAt).toBeGreaterThanOrEqual(C.DRAW_DISTANCE);
    expect(Math.min(...obstacles.map((e) => e.wz))).toBe(C.FIRST_ROW_AT);
  });

  it('never blocks all three lanes with wagons', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const spawner = new Spawner(seededRandom(seed));
      for (let i = 0; i < 200; i++) {
        const row = spawner.spawnRow(i * 20, 999); // late game: triple rows allowed
        const wagons = Object.values(row).filter((kind) => kind === 'cart').length;
        expect(wagons).toBeLessThan(3);
      }
    }
  });

  it('only spawns triple rows after the warm-up time', () => {
    const spawner = new Spawner(seededRandom(7));
    for (let i = 0; i < 300; i++) {
      const row = spawner.spawnRow(i * 20, 0);
      expect(Object.keys(row).length).toBeLessThanOrEqual(2);
    }
  });

  it('places gems in lines of five', () => {
    const spawner = new Spawner(seededRandom(3));
    spawner.spawnGems(0, {}, 100);
    const gems = spawner.entities.filter((e) => e.kind === 'gem');
    expect(gems).toHaveLength(5);
    expect(new Set(gems.map((g) => g.lane))).toEqual(new Set([0]));
  });

  it('arcs gems over a boulder', () => {
    const spawner = new Spawner(seededRandom(3));
    spawner.spawnGems(0, { 0: 'rock' }, 100);
    const heights = spawner.entities.map((g) => g.y);
    expect(Math.max(...heights)).toBeGreaterThan(C.OBSTACLES.rock.height + 0.5);
  });

  it('removes entities behind the camera and collected gems', () => {
    const spawner = new Spawner(seededRandom(5));
    spawner.entities = [
      { kind: 'rock', wz: 5 },
      { kind: 'rock', wz: 50 },
      { kind: 'gem', wz: 60, collected: true },
    ];
    spawner.cull(10);
    expect(spawner.entities).toEqual([{ kind: 'rock', wz: 50 }]);
  });

  it('recycles scenery that passed the camera', () => {
    const spawner = new Spawner(seededRandom(9));
    spawner.recycleProps(30);
    for (const prop of spawner.props) expect(prop.wz - 30).toBeGreaterThanOrEqual(0.6);
  });
});

describe('long vehicles near the camera', () => {
  it('a truck stays until its back end has passed the camera', () => {
    const spawner = new Spawner(seededRandom(3));
    spawner.entities = [{ kind: 'truck', wz: 12, depth: 4.4 }];
    spawner.cull(10); // centre 2 ahead, back 4.2 ahead: still beside the runner
    expect(spawner.entities).toHaveLength(1);
    spawner.cull(12); // centre at the camera, back end 2.2 ahead: still visible
    expect(spawner.entities).toHaveLength(1);
    spawner.cull(13.5); // back end only 0.7 ahead: gone
    expect(spawner.entities).toHaveLength(0);
  });
});
