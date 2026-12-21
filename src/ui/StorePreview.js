import { Player, drawPortrait } from '../objects/Player.js';

const PREVIEW_SPEED = 12; // jogging pace for the stride animation

/**
 * The animated runner on the store screen: faces the camera and jogs in
 * place wearing whatever is selected, using the same drawing code as the game.
 */
export class StorePreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.player = new Player();
    this.clock = 0;
  }

  setLook(look) {
    this.player.setLook(look);
  }

  render(dt) {
    const { canvas, ctx, player } = this;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const scale = h / 2.2; // fills the stage; leaves room for Bolt's antenna
    const x = w / 2;
    const y = h * 0.965;

    // Spotlight on the floor
    const glow = ctx.createRadialGradient(x, y, 0, x, y, scale * 0.9);
    glow.addColorStop(0, 'rgba(255,255,255,.16)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(x, y, scale * 0.9, scale * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, scale * 0.42, scale * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    this.clock += dt;
    player.advanceStride(dt, PREVIEW_SPEED);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    player.drawBody(ctx, true, { front: true, clock: this.clock });
    ctx.restore();
  }
}

const PORTRAIT_PX = 44;

/** A small face portrait for a store list row. */
export function makePortrait(doc, look) {
  const canvas = doc.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = Math.round(PORTRAIT_PX * dpr);
  canvas.className = 'item__swatch item__portrait';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawPortrait(ctx, look, PORTRAIT_PX);
  return canvas;
}
