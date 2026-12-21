import { describe, it, expect } from 'vitest';
import { Renderer } from '../src/core/Renderer.js';
import { MAPS } from '../src/maps.js';

/**
 * Builds a Renderer without a real canvas: only the projection maths and a
 * recording context. Real canvases throw on a negative ellipse radius, so the
 * fake does too.
 */
function fakeRenderer() {
  const calls = [];
  const ctx = {
    beginPath() {},
    fill() {},
    ellipse(x, y, rx, ry) {
      if (rx < 0 || ry < 0) throw new RangeError('negative radius');
      calls.push('ellipse');
    },
  };
  const r = Object.create(Renderer.prototype);
  r.ctx = ctx;
  r.map = MAPS[0];
  r.view = { width: 800, height: 600, focal: 360, horizon: 228, camX: 0 };
  return { r, calls };
}

describe('Renderer', () => {
  it('projects far points closer to the horizon', () => {
    const { r } = fakeRenderer();
    const near = r.project(0, 0, 4);
    const far = r.project(0, 0, 40);
    expect(far[1]).toBeLessThan(near[1]);
    expect(far[2]).toBeLessThan(near[2]);
  });

  // Regression: a trailer passing the player drew its shadow behind the camera,
  // which threw and froze the game.
  it('skips shadows at or behind the camera instead of throwing', () => {
    const { r, calls } = fakeRenderer();
    expect(() => r.groundShadow(0, -0.3, 1.2)).not.toThrow();
    expect(() => r.groundShadow(0, 0, 1.2)).not.toThrow();
    expect(calls).toHaveLength(0);
    r.groundShadow(0, 5, 1.2);
    expect(calls).toHaveLength(1);
  });
});
