import { CONFIG as C } from '../config.js';

const GRAVITY = 8;
const TAU = Math.PI * 2;

/**
 * Short-lived sparks (crystals) and dust puffs (landing, sliding).
 * Particles live in world space so they scroll with the road.
 */
export class Particles {
  constructor() {
    this.list = [];
    this.dustColor = '235,200,160';
  }

  /** Dust takes the colour of the map's ground ("r,g,b"). */
  setDustColor(rgb) {
    this.dustColor = rgb;
  }

  clear() {
    this.list.length = 0;
  }

  /** Burst of sparks where a crystal was collected. */
  sparkle(gem) {
    for (let i = 0; i < 10; i++) {
      this.list.push({
        x: gem.lane * C.LANE_WIDTH,
        y: gem.y,
        wz: gem.wz,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 4,
        life: 0.45,
        size: 0.035 + Math.random() * 0.03,
        color: '200,255,245',
      });
    }
  }

  /** Dust kicked up at the player's feet. */
  dust(x, wz, count = 6, ground = 0) {
    for (let i = 0; i < count; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 0.7,
        y: ground + 0.05, // road, or the roof the runner is on
        wz: wz + Math.random() * 0.4,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 0.5 + Math.random() * 1.5,
        life: 0.4,
        size: 0.08 + Math.random() * 0.08,
        color: this.dustColor,
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= GRAVITY * dt;
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  /** @param {import('../core/Renderer.js').Renderer} r */
  draw(r, distance) {
    const { ctx } = r;
    for (const p of this.list) {
      const z = p.wz - distance;
      if (z < 1) continue;
      const [sx, sy, s] = r.project(p.x, Math.max(0, p.y), z);
      const alpha = Math.min(1, p.life * 2.5) * 0.85;
      ctx.fillStyle = `rgba(${p.color},${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.8, p.size * s), 0, TAU);
      ctx.fill();
    }
  }
}
