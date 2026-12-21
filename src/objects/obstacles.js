import { CONFIG as C } from '../config.js';

const TAU = Math.PI * 2;

/** Creates an obstacle entity using the sizes from CONFIG.OBSTACLES. */
export function createObstacle(kind, lane, wz) {
  const { depth, width, height } = C.OBSTACLES[kind];
  return { kind, lane, wz, depth, width, height };
}

// ---------- Rockfall (low: jump over) ----------

// [x offset, centre height, radius x, radius y]: back stones first.
const BOULDERS = [
  [-0.4, 0.3, 0.42, 0.32],
  [0.36, 0.27, 0.38, 0.28],
  [0, 0.46, 0.56, 0.45],
];

export function drawRock(r, rock, z) {
  const { ctx } = r;
  const x = rock.lane * C.LANE_WIDTH;
  r.groundShadow(x, z, 1, 0.38);

  for (const [dx, cy, rx, ry] of BOULDERS) {
    const [sx, sy, s] = r.project(x + dx, cy, z);
    const g = ctx.createRadialGradient(sx - rx * s * 0.35, sy - ry * s * 0.5, rx * s * 0.1, sx, sy, rx * s * 1.15);
    g.addColorStop(0, '#c4936c');
    g.addColorStop(0.5, '#80553f');
    g.addColorStop(1, '#3f2620');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx * s, ry * s, 0, 0, TAU);
    ctx.fill();
  }
}

// ---------- Steel barrier (high: slide under) ----------

const STEEL = ['#4a4448', '#5f585c', '#2c272a'];

export function drawBeam(r, beam, z, clock) {
  const { ctx } = r;
  const x = beam.lane * C.LANE_WIDTH;
  const top = 1.7;

  r.box(x - 1.12, 0.16, 0, 1.9, z, 0.22, ...STEEL);
  r.box(x + 1.12, 0.16, 0, 1.9, z, 0.22, ...STEEL);
  r.box(x, 2.5, C.BEAM_CLEARANCE, top, z, 0.3, '#f0b429', '#ffd166', '#b07a12');

  const zf = z - 0.15;
  if (zf < 0.9) return;

  // Hazard stripes, clipped to the girder's front face
  const tl = r.project(x - 1.25, top, zf);
  const br = r.project(x + 1.25, C.BEAM_CLEARANCE, zf);
  const h = br[1] - tl[1];
  ctx.save();
  ctx.beginPath();
  ctx.rect(tl[0], tl[1], br[0] - tl[0], h);
  ctx.clip();
  ctx.fillStyle = '#1c1a1c';
  ctx.beginPath();
  for (let sx = tl[0] - h; sx < br[0]; sx += h * 1.3) {
    ctx.moveTo(sx, br[1]);
    ctx.lineTo(sx + h * 0.6, br[1]);
    ctx.lineTo(sx + h * 1.6, tl[1]);
    ctx.lineTo(sx + h, tl[1]);
    ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(tl[0], tl[1], br[0] - tl[0], Math.max(1, h * 0.12));
  ctx.restore();

  // Blinking warning lights on the posts
  const on = Math.sin(clock * 8 + beam.wz) > 0;
  for (const px of [-1.12, 1.12]) {
    const [lx, ly, s] = r.project(x + px, 2, zf);
    if (on) {
      ctx.fillStyle = 'rgba(255,70,50,.28)';
      ctx.beginPath();
      ctx.arc(lx, ly, 0.28 * s, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = on ? '#ff4632' : '#5e1a15';
    ctx.beginPath();
    ctx.arc(lx, ly, 0.09 * s, 0, TAU);
    ctx.fill();
  }
}

// ---------- Cargo trailer (tall: change lane) ----------

const TRAILERS = [
  { front: '#e9e4dc', top: '#f6f2ec', side: '#b3aca2', stripe: '#ff6a3d' },
  { front: '#2f6f6b', top: '#3f8a85', side: '#1f4f4c', stripe: '#f0b429' },
  { front: '#8e3b26', top: '#a84a31', side: '#622819', stripe: '#e9e4dc' },
];

export function drawCart(r, cart, z) {
  const { ctx } = r;
  const x = cart.lane * C.LANE_WIDTH;
  const pal = TRAILERS[Math.abs(Math.floor(cart.wz)) % TRAILERS.length];
  r.groundShadow(x, z - 1.1, 1.25, 0.4);
  r.box(x, 1.95, 0.5, 2.6, z, cart.depth, pal.front, pal.top, pal.side);

  const zf = z - cart.depth / 2;
  if (zf < 0.9) return;
  const P = (px, py) => r.project(x + px, py, zf);
  const s = P(0, 0)[2];

  // Wheels and underride bar
  ctx.fillStyle = '#141113';
  for (const wx of [-0.64, 0.64]) {
    const a = P(wx - 0.25, 0.5);
    const b = P(wx + 0.25, 0);
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }
  r.polygon([P(-0.92, 0.5), P(0.92, 0.5), P(0.92, 0.36), P(-0.92, 0.36)], '#1f1b1d');

  // Corrugated panels and the door seam
  ctx.strokeStyle = 'rgba(0,0,0,.13)';
  ctx.lineWidth = Math.max(1, 0.025 * s);
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    if (i === 0) continue;
    const a = P(i * 0.11, 2.52);
    const b = P(i * 0.11, 0.62);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.4)';
  ctx.lineWidth = Math.max(1, 0.04 * s);
  ctx.beginPath();
  const seamTop = P(0, 2.55);
  const seamBottom = P(0, 0.55);
  ctx.moveTo(seamTop[0], seamTop[1]);
  ctx.lineTo(seamBottom[0], seamBottom[1]);
  ctx.stroke();

  // Reflective stripe
  r.polygon([P(-0.975, 0.8), P(0.975, 0.8), P(0.975, 0.66), P(-0.975, 0.66)], pal.stripe);

  // Door handles
  ctx.fillStyle = '#3a3436';
  for (const hx of [-0.14, 0.14]) {
    const a = P(hx - 0.025, 1.75);
    const b = P(hx + 0.025, 1.2);
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }

  // Tail lights with glow
  for (const lx of [-0.8, 0.8]) {
    const a = P(lx - 0.11, 1.02);
    const b = P(lx + 0.11, 0.86);
    const pad = 0.08 * s;
    ctx.fillStyle = 'rgba(255,50,40,.25)';
    ctx.fillRect(a[0] - pad, a[1] - pad, b[0] - a[0] + pad * 2, b[1] - a[1] + pad * 2);
    ctx.fillStyle = '#ff3a2e';
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }
}
