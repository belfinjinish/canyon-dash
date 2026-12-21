import { describe, expect, it } from 'vitest';
import { MAPS, DEFAULT_MAP_ID, getMap, isMapId, previewGradient } from '../src/maps.js';
import { hasPainter, randomSceneryKind } from '../src/objects/scenery.js';
import { sanitizeRuns } from '../src/systems/leaderboard.js';
import { Spawner } from '../src/systems/Spawner.js';

describe('maps', () => {
  it('have unique ids and the fields the renderer needs', () => {
    expect(new Set(MAPS.map((m) => m.id)).size).toBe(MAPS.length);
    for (const m of MAPS) {
      for (const key of ['name', 'short', 'blurb', 'sky', 'body', 'clouds', 'ranges', 'ground', 'road', 'shoulder', 'haze', 'dust', 'shadow']) {
        expect(m[key], `${m.id}.${key}`).toBeDefined();
      }
      expect(m.ground).toHaveLength(3);
      expect(m.road).toHaveLength(3);
    }
  });

  it('only use scenery kinds that can be drawn, each with a palette', () => {
    for (const m of MAPS) {
      for (const [kind, weight] of Object.entries(m.scenery)) {
        expect(hasPainter(kind), `${m.id}: ${kind}`).toBe(true);
        expect(weight).toBeGreaterThan(0);
        expect(m.palette[kind], `${m.id} palette.${kind}`).toBeDefined();
      }
    }
  });

  it('fall back to the default map for unknown ids', () => {
    expect(getMap('nope').id).toBe(DEFAULT_MAP_ID);
    expect(getMap(null).id).toBe(DEFAULT_MAP_ID);
    expect(getMap('frost').id).toBe('frost');
    expect(isMapId('coast')).toBe(true);
    expect(isMapId('__proto__')).toBe(false);
  });

  it('build a CSS gradient preview', () => {
    expect(previewGradient(MAPS[0])).toMatch(/^linear-gradient\(/);
  });
});

describe('scenery by map', () => {
  it('picks only kinds from the given weights', () => {
    let i = 0;
    const random = () => (i++ % 10) / 10;
    for (let n = 0; n < 50; n++) {
      expect(['pine', 'snowrock']).toContain(randomSceneryKind(random, { pine: 1, snowrock: 1 }));
    }
  });

  it('re-dresses the roadside when the map changes', () => {
    const spawner = new Spawner();
    spawner.setScenery(getMap('coast').scenery);
    for (const prop of spawner.props) expect(['palm', 'shrub', 'stone']).toContain(prop.kind);
  });
});

describe('saved runs and maps', () => {
  it('keep a valid map id and drop an unknown one', () => {
    const runs = sanitizeRuns([
      { score: 10, distance: 5, gems: 1, at: 1, map: 'night' },
      { score: 5, distance: 2, gems: 0, at: 2, map: 'evil' },
    ]);
    expect(runs[0].map).toBe('night');
    expect(runs[1]).not.toHaveProperty('map');
  });
});
