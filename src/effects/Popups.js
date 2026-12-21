import { CONFIG as C } from '../config.js';

const LIFE = 0.9; // seconds on screen
const RISE = 0.9; // world units it floats up

/**
 * Floating text like "+10" or "×3" that pops up above the runner,
 * rises and fades out. Positioned in world space at the player's depth,
 * so it scales with the scene.
 */
export class Popups {
  constructor() {
    this.list = [];
  }

  clear() {
    this.list.length = 0;
  }

  /**
   * @param {string} text
   * @param {{x?: number, y?: number, color?: string, size?: number}} [options]
   *        x/y in world units; size is the text height in world units
   */
  add(text, { x = 0, y = 2.1, color = '#ffffff', size = 0.42 } = {}) {
    // Small sideways jitter so quick popups don't stack exactly on top of each other.
    this.list.push({ text, x: x + (Math.random() - 0.5) * 0.4, y, color, size, age: 0 });
  }

  update(dt) {
    for (const p of this.list) p.age += dt;
    this.list = this.list.filter((p) => p.age < LIFE);
  }

  /** @param {import('../core/Renderer.js').Renderer} r */
  draw(r) {
    const { ctx } = r;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of this.list) {
      const t = p.age / LIFE;
      const [sx, sy, s] = r.project(p.x, p.y + t * RISE, C.PLAYER_Z);
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.4 : 1; // quick scale-in
      const px = Math.max(10, Math.round(p.size * s * pop));
      ctx.globalAlpha = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
      ctx.font = `italic 800 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      ctx.lineWidth = Math.max(2, px * 0.14);
      ctx.strokeStyle = 'rgba(20,10,14,.6)';
      ctx.strokeText(p.text, sx, sy);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, sy);
    }
    ctx.restore();
  }
}
