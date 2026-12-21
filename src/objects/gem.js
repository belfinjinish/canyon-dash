import { CONFIG as C } from '../config.js';

export function createGem(lane, wz, y) {
  return { kind: 'gem', lane, wz, y };
}

// Sprites are drawn once (on first use) and scaled with drawImage,
// which is much cheaper than drawing gradients for every gem every frame.
const SPRITE_SIZE = 96;
let glowSprite = null;
let crystalSprite = null;

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = SPRITE_SIZE;
  return [c, c.getContext('2d')];
}

function buildSprites() {
  const mid = SPRITE_SIZE / 2;

  const [glow, gctx] = makeCanvas();
  const g = gctx.createRadialGradient(mid, mid, 2, mid, mid, mid);
  g.addColorStop(0, 'rgba(120,255,228,.6)');
  g.addColorStop(0.5, 'rgba(120,255,228,.15)');
  g.addColorStop(1, 'rgba(120,255,228,0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  const [crystal, c] = makeCanvas();
  const h = SPRITE_SIZE * 0.42;
  const w = SPRITE_SIZE * 0.3;
  const facet = (color, points) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (const [px, py] of points.slice(1)) c.lineTo(px, py);
    c.closePath();
    c.fill();
  };
  facet('#3be3cb', [[mid, mid - h], [mid - w, mid - h * 0.25], [mid, mid + h]]);
  facet('#139a89', [[mid, mid - h], [mid + w, mid - h * 0.25], [mid, mid + h]]);
  facet('#d4fff7', [[mid, mid - h], [mid - w, mid - h * 0.25], [mid, mid - h * 0.02], [mid + w, mid - h * 0.25]]);
  facet('rgba(255,255,255,.35)', [[mid - w * 0.55, mid - h * 0.2], [mid - w * 0.2, mid - h * 0.12], [mid - w * 0.05, mid + h * 0.6]]);

  glowSprite = glow;
  crystalSprite = crystal;
}

/** A floating, spinning crystal with a soft glow. */
export function drawGem(r, gem, z, clock) {
  if (!crystalSprite) buildSprites();
  const { ctx } = r;
  const [sx, sy, s] = r.project(gem.x ?? gem.lane * C.LANE_WIDTH, gem.y, z);
  const bob = Math.sin(clock * 4 + gem.wz) * 0.06 * s;
  const glowSize = 1.4 * s;
  ctx.drawImage(glowSprite, sx - glowSize / 2, sy - glowSize / 2 + bob, glowSize, glowSize);

  const size = 0.75 * s;
  const spin = 0.3 + 0.7 * Math.abs(Math.cos(clock * 3 + gem.wz));
  ctx.drawImage(crystalSprite, sx - (size * spin) / 2, sy - size / 2 + bob, size * spin, size);
}
