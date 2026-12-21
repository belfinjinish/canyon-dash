import { CONFIG as C } from '../config.js';
import { createObstacle } from '../objects/obstacles.js';
import { createGem } from '../objects/gem.js';
import { createPower } from '../objects/powerup.js';
import { POWER_KINDS } from './PowerUps.js';
import { randomSceneryKind } from '../objects/scenery.js';

/**
 * Generates the endless world: obstacle rows, gem lines and roadside scenery.
 *
 * Everything is positioned by "world z" (wz): its distance from the start
 * of the run. An entity's distance from the camera is wz - distanceTravelled.
 *
 * The random source can be injected so tests are deterministic.
 */
export class Spawner {
  constructor(random = Math.random, sceneryWeights = undefined) {
    this.random = random;
    this.sceneryWeights = sceneryWeights;
    this.hazard = null; // the current map's own obstacle
    this.props = [];
    for (let wz = 2; wz < C.DRAW_DISTANCE; wz += C.PROP_SPACING) {
      for (const side of [-1, 1]) this.props.push(this.randomizeProp({ side, wz }));
    }
    this.reset();
  }

  reset() {
    this.entities = []; // obstacles and gems
    this.nextRowAt = C.FIRST_ROW_AT;
  }

  pick(items) {
    return items[Math.floor(this.random() * items.length)];
  }

  shuffle(items) {
    return items
      .map((value) => [this.random(), value])
      .sort((a, b) => a[0] - b[0])
      .map(([, value]) => value);
  }

  // ---------- Scenery ----------

  /** Uses a map's scenery mix, and re-dresses the roadside right away. */
  /** The map's own obstacle kind (see CONFIG.OBSTACLES), or null. */
  setHazard(kind) {
    this.hazard = kind ?? null;
  }

  setScenery(weights) {
    this.sceneryWeights = weights;
    for (const prop of this.props) this.randomizeProp(prop);
  }

  randomizeProp(prop) {
    prop.kind = randomSceneryKind(this.random, this.sceneryWeights);
    prop.offset = 1.2 + this.random() * 4;
    prop.seed = this.random();
    return prop;
  }

  /** Moves scenery when the distance counter resets (new run). */
  shiftProps(delta) {
    for (const prop of this.props) prop.wz += delta;
  }

  /** Scenery that passed the camera is moved to the far end. */
  recycleProps(distance) {
    for (const prop of this.props) {
      if (prop.wz - distance < 0.6) {
        prop.wz += C.DRAW_DISTANCE;
        this.randomizeProp(prop);
      }
    }
  }

  // ---------- Obstacles & gems ----------

  /** Keeps the road filled with obstacle rows up to the draw distance. */
  spawnAhead(distance, elapsed, speed) {
    while (this.nextRowAt < distance + C.DRAW_DISTANCE) {
      const truck = this.hazard === 'truck' && this.nextRowAt > C.TRUCK_FIRST_AT && this.random() < C.TRUCK_CHANCE;
      if (truck) this.spawnTruck();
      else this.spawnRow(this.nextRowAt, elapsed);
      this.nextRowAt += speed * C.ROW_GAP_FACTOR + C.ROW_GAP_MIN;
    }
  }

  /** One row of 1–3 obstacles. Never blocks all three lanes with wagons. */
  spawnRow(wz, elapsed) {
    const lanes = this.shuffle(C.LANES);
    const allowTriple = elapsed > C.TRIPLE_ROW_AFTER && this.random() < 0.15;
    const count = allowTriple ? 3 : this.random() < 0.5 ? 1 : 2;
    const row = {};

    const kinds = ['rock', 'beam', 'cart', 'cart'];
    if (this.hazard && this.hazard !== 'truck') kinds.push(this.hazard, this.hazard);
    for (let i = 0; i < count; i++) {
      let kind = this.pick(kinds);
      // never block all three lanes
      if (i === 2 && C.OBSTACLES[kind].pass === 'dodge') kind = this.random() < 0.5 ? 'rock' : 'beam';
      row[lanes[i]] = kind;
      this.entities.push(createObstacle(kind, lanes[i], wz));
    }

    const gemLane = this.random() < C.GEM_CHANCE ? this.pick(C.LANES) : null;
    if (gemLane !== null) this.spawnGems(gemLane, row, wz);

    // Now and then, a power-up floats in a lane this row leaves open
    if (wz > C.POWER_FIRST_AT && this.random() < C.POWER_CHANCE) {
      const free = C.LANES.filter((lane) => !(lane in row) && lane !== gemLane);
      if (free.length) this.entities.push(createPower(this.pick(POWER_KINDS), this.pick(free), wz));
    }
    return row;
  }

  /** A line of 5 gems; arcs over a boulder so the player must jump for them. */
  /** A truck in a row of its own, with room in front for it to drive into. */
  spawnTruck() {
    this.nextRowAt += C.TRUCK_LEAD;
    const wz = this.nextRowAt;
    const lane = this.pick(C.LANES);
    const truck = createObstacle('truck', lane, wz);
    truck.tint = Math.floor(this.random() * 3);
    this.entities.push(truck);
    if (this.random() < C.GEM_CHANCE) this.spawnGems(this.pick(C.LANES.filter((l) => l !== lane)), {}, wz);
    return truck;
  }

  spawnGems(lane, row, wz) {
    const blocker = row[lane];
    for (let i = 0; i < 5; i++) {
      if (blocker && C.OBSTACLES[blocker].pass === 'jump') {
        const u = (i - 2) / 2.5;
        this.entities.push(createGem(lane, wz + (i - 2) * 1.7, 0.7 + 1.1 * (1 - u * u)));
      } else if (blocker) {
        this.entities.push(createGem(lane, wz - 14 + i * 2, 0.7)); // before the obstacle
      } else {
        this.entities.push(createGem(lane, wz - 6 + i * 2.2, 0.7)); // free lane
      }
    }
  }

  /** Removes entities fully behind the camera (their back end, for long ones) and collected gems. */
  cull(distance) {
    this.entities = this.entities.filter((e) => e.wz + (e.depth ?? 0) / 2 - distance > 0.8 && !e.collected);
  }
}
