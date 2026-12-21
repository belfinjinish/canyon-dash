import { describe, expect, it } from 'vitest';
import { speedForDistance } from '../src/systems/pace.js';
import { CONFIG as C } from '../src/config.js';

describe('speedForDistance', () => {
  it('starts slow', () => {
    expect(speedForDistance(0)).toBe(C.START_SPEED);
  });

  it('rises only a little as the distance grows', () => {
    expect(speedForDistance(1000)).toBeGreaterThan(speedForDistance(500));
    // the first kilometre adds less than two units of speed
    expect(speedForDistance(1000) - speedForDistance(0)).toBeLessThan(2);
  });

  it('never passes the top speed', () => {
    expect(speedForDistance(1e6)).toBe(C.MAX_SPEED);
    expect(speedForDistance(-5)).toBe(C.START_SPEED);
  });
});
