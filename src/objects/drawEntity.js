import { drawRock, drawBeam, drawCart } from './obstacles.js';
import { drawGem } from './gem.js';
import { drawPower } from './powerup.js';
import { drawTumbleweed, drawIce, drawUmbrella, drawTruck } from './hazards.js';
import { drawScenery } from './scenery.js';

const DRAWERS = Object.freeze({
  rock: drawRock,
  beam: drawBeam,
  cart: drawCart,
  gem: drawGem,
  power: drawPower,
  tumbleweed: drawTumbleweed,
  ice: drawIce,
  umbrella: drawUmbrella,
  truck: drawTruck,
  cactus: drawScenery,
  shrub: drawScenery,
  stone: drawScenery,
  pine: drawScenery,
  snowrock: drawScenery,
  palm: drawScenery,
  post: drawScenery,
});

/** Draws any world entity (obstacle, gem or scenery) by its kind. */
export function drawEntity(r, entity, z, clock) {
  DRAWERS[entity.kind](r, entity, z, clock);
}
