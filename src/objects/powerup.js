import { CONFIG as C } from '../config.js';
import { POWER_INFO } from '../systems/PowerUps.js';

const TAU = Math.PI * 2;

export function createPower(power, lane, wz, y = 0.95) {
  return { kind: 'power', power, lane, wz, y };
}

/** Icons are drawn in a unit circle (radius 1). */
const ICONS = {
  magnet(ctx) {
    ctx.lineCap = 'butt';
    ctx.lineWidth = 0.32;
    ctx.strokeStyle = '#ff4f6d';
    ctx.beginPath();
    ctx.arc(0, -0.05, 0.42, Math.PI, 0, true);
    ctx.stroke();
    ctx.strokeStyle = '#e9edf2'; // silver tips
    ctx.beginPath();
    ctx.moveTo(-0.42, -0.05);
    ctx.lineTo(-0.42, -0.42);
    ctx.moveTo(0.42, -0.05);
    ctx.lineTo(0.42, -0.42);
    ctx.stroke();
  },
  shield(ctx) {
    ctx.fillStyle = '#4fb0ff';
    ctx.beginPath();
    ctx.moveTo(0, -0.62);
    ctx.quadraticCurveTo(0.35, -0.45, 0.52, -0.48);
    ctx.quadraticCurveTo(0.55, 0.25, 0, 0.62);
    ctx.quadraticCurveTo(-0.55, 0.25, -0.52, -0.48);
    ctx.quadraticCurveTo(-0.35, -0.45, 0, -0.62);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath();
    ctx.moveTo(0, -0.5);
    ctx.quadraticCurveTo(-0.3, -0.36, -0.42, -0.38);
    ctx.quadraticCurveTo(-0.42, 0.2, 0, 0.5);
    ctx.fill();
  },
  double(ctx) {
    ctx.fillStyle = '#ffd27a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.scale(0.01, 0.01); // tiny font sizes render poorly: draw at 100x
    ctx.font = 'italic 800 100px "Barlow Condensed", sans-serif';
    ctx.fillText('2×', 0, 6);
    ctx.restore();
  },
  jump(ctx) {
    ctx.strokeStyle = '#39ff88';
    ctx.lineWidth = 0.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const y of [0.05, -0.32]) {
      ctx.moveTo(-0.38, y + 0.3);
      ctx.lineTo(0, y);
      ctx.lineTo(0.38, y + 0.3);
    }
    ctx.stroke();
  },
};

/** A glowing orb with the power-up's icon, bobbing and pulsing. */
export function drawPower(r, e, z, clock) {
  const { ctx } = r;
  const bob = Math.sin(clock * 3 + e.wz) * 0.12;
  const [sx, sy, s] = r.project(e.lane * C.LANE_WIDTH, e.y + bob, z);
  const color = POWER_INFO[e.power].color;
  const radius = 0.42 * s * (1 + Math.sin(clock * 6) * 0.04);

  const glow = ctx.createRadialGradient(sx, sy, radius * 0.5, sx, sy, radius * 2.2);
  glow.addColorStop(0, `${color}88`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, radius * 2.2, 0, TAU);
  ctx.fill();

  ctx.fillStyle = 'rgba(16,12,20,.82)';
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, radius * 0.14);
  ctx.stroke();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(radius * 0.8, radius * 0.8);
  ICONS[e.power](ctx);
  ctx.restore();
}
