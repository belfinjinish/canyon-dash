import { describe, it, expect } from 'vitest';
import { Renderer, frameView, pixelRatio } from '../src/core/Renderer.js';
import { CONFIG as C } from '../src/config.js';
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
  r.view = { width: 800, height: 600, focal: 360, horizon: 228, camX: 0, camY: 3.2 };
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

describe('screen framing', () => {
  const feetY = (v) => v.horizon + (v.camY * v.focal) / C.PLAYER_Z;

  it('keeps the classic low camera on wide screens', () => {
    const v = frameView(1280, 720);
    expect(v.camY).toBe(C.CAMERA_HEIGHT);
    expect(feetY(v)).toBeGreaterThan(720 * 0.8);
  });

  it('fills a portrait phone with road, not sky', () => {
    const v = frameView(390, 844);
    expect(v.horizon).toBeLessThan(844 * 0.4);
    expect(feetY(v) / 844).toBeCloseTo(0.83, 2);
    expect(v.camY).toBeGreaterThan(C.CAMERA_HEIGHT);
    expect(v.camY).toBeLessThanOrEqual(C.MAX_CAMERA_HEIGHT);
  });

  it('keeps all three lanes on screen in portrait', () => {
    const v = frameView(390, 844);
    const lanesWide = (3 * C.LANE_WIDTH * v.focal) / C.PLAYER_Z;
    expect(lanesWide).toBeLessThanOrEqual(390);
  });
});

describe('pixel ratio', () => {
  it('draws phones sharply at their dense pixel ratio', () => {
    expect(pixelRatio(390, 844, 1, 3)).toBeGreaterThanOrEqual(2);
  });

  it('never drops below one pixel per point when slowed down', () => {
    expect(pixelRatio(390, 844, C.MIN_QUALITY, 3)).toBeGreaterThanOrEqual(1);
    expect(pixelRatio(1920, 1080, C.MIN_QUALITY, 2)).toBeGreaterThanOrEqual(1);
  });

  it('caps the pixel count on big screens', () => {
    const r = pixelRatio(1600, 900, 1, 2);
    expect(1600 * 900 * r * r).toBeLessThanOrEqual(C.PIXEL_BUDGET * 1.01);
  });
});
