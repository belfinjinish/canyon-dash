import { CONFIG as C } from '../config.js';

const TAU = Math.PI * 2;

/** Every scenery kind that has a painter. Maps choose from these. */
export const SCENERY_KINDS = Object.freeze(['cactus', 'shrub', 'stone', 'post', 'pine', 'snowrock', 'palm']);

const CANYON_WEIGHTS = Object.freeze({ cactus: 0.4, shrub: 0.2, stone: 0.22, post: 0.18 });

/**
 * Picks a scenery kind using a map's weights, e.g. { pine: 0.6, post: 0.4 }.
 * @param {() => number} random
 * @param {Record<string, number>} weights
 */
export function randomSceneryKind(random = Math.random, weights = CANYON_WEIGHTS) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = random() * total;
  for (const [kind, w] of entries) {
    r -= w;
    if (r < 0) return kind;
  }
  return entries[entries.length - 1][0];
}

// Painters draw in local units (the canvas is scaled so 1 = one world unit,
// y negative is up). Each receives the map's colours for its kind.

let shadowColor = 'rgba(40,16,14,.28)';

function shadow(ctx, w) {
  ctx.fillStyle = shadowColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, w, w * 0.22, 0, 0, TAU);
  ctx.fill();
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

// ----- Desert -----

function cactusLimb(ctx, x, y, w, h, [base, lit]) {
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w / 2);
  ctx.fill();
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.roundRect(x + w * 0.55, y + w * 0.15, w * 0.3, h - w * 0.3, w * 0.15);
  ctx.fill();
}

function drawCactus(ctx, seed, pal) {
  const h = 2 + seed * 1.6;
  shadow(ctx, 0.6);
  cactusLimb(ctx, -0.7, -h * 0.72, 0.3, h * 0.36, pal);
  ctx.fillStyle = pal[0];
  ctx.fillRect(-0.6, -h * 0.44, 0.45, 0.24);
  cactusLimb(ctx, 0.42, -h * 0.86, 0.3, h * 0.42, pal);
  ctx.fillRect(0.18, -h * 0.52, 0.4, 0.24);
  cactusLimb(ctx, -0.24, -h, 0.48, h, pal);
}

function drawShrub(ctx, seed, [base, lit]) {
  const k = 0.7 + seed * 0.5;
  shadow(ctx, 0.7 * k);
  for (const [bx, by, br] of [[-0.32, -0.28, 0.32], [0.3, -0.26, 0.3], [0, -0.42, 0.38]]) {
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(bx * k, by * k, br * k, 0, TAU);
    ctx.fill();
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.arc((bx + br * 0.25) * k, (by - br * 0.25) * k, br * 0.55 * k, 0, TAU);
    ctx.fill();
  }
}

/** Layered rock spire (hoodoo). */
function drawStone(ctx, seed, [dark, light, top]) {
  const h = 1.4 + seed * 2.2;
  shadow(ctx, 1);
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const w = 1 - t * 0.45 + (i % 2) * 0.12;
    const y0 = -h * t;
    const y1 = -h * (t + 1 / layers) - 0.02;
    polygon(ctx, i % 2 ? light : dark, [[-w * 0.55, y0], [-w * 0.48, y1], [w * 0.48, y1], [w * 0.55, y0]]);
    ctx.fillStyle = 'rgba(255,220,180,.14)';
    ctx.fillRect(w * 0.15, y1, w * 0.33, y0 - y1);
  }
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.ellipse(0, -h, 0.5, 0.16, 0, 0, TAU);
  ctx.fill();
}

/** Weathered utility pole with insulators. */
function drawPost(ctx, seed, [wood, woodLit, arm]) {
  shadow(ctx, 0.35);
  ctx.fillStyle = wood;
  ctx.fillRect(-0.09, -4.2, 0.18, 4.2);
  ctx.fillStyle = woodLit;
  ctx.fillRect(0.02, -4.2, 0.05, 4.2);
  ctx.fillStyle = arm;
  ctx.fillRect(-0.75, -3.9, 1.5, 0.14);
  ctx.fillStyle = '#cfd6d4';
  for (const ix of [-0.62, -0.25, 0.25, 0.62]) ctx.fillRect(ix - 0.04, -4.05, 0.08, 0.15);
}

// ----- Snow -----

/** Snowy pine: three stacked tiers with snow on the tips. */
function drawPine(ctx, seed, [dark, lit, snow]) {
  const h = 2.6 + seed * 1.8;
  shadow(ctx, 0.8);
  ctx.fillStyle = '#4a3324';
  ctx.fillRect(-0.1, -h * 0.2, 0.2, h * 0.2);
  const tiers = [
    [0.15, 0.62, 0.85],
    [0.38, 0.8, 0.65],
    [0.6, 1, 0.45],
  ];
  for (const [bottom, topAt, half] of tiers) {
    const yb = -h * bottom;
    const yt = -h * topAt;
    polygon(ctx, dark, [[-half, yb], [0, yt], [half, yb]]);
    polygon(ctx, lit, [[0, yt], [half, yb], [half * 0.2, yb]]); // sunlit right side
    polygon(ctx, snow, [[-half, yb], [-half * 0.5, yb - 0.12], [0, yb - 0.05], [half * 0.55, yb - 0.13], [half, yb]]);
  }
  polygon(ctx, snow, [[-0.13, -h * 0.9], [0, -h], [0.13, -h * 0.9]]);
}

function drawSnowRock(ctx, seed, [dark, light, snow]) {
  const k = 0.8 + seed * 0.8;
  shadow(ctx, 1 * k);
  polygon(ctx, dark, [[-1 * k, 0], [-0.8 * k, -0.6 * k], [-0.2 * k, -0.9 * k], [0.6 * k, -0.75 * k], [1 * k, 0]]);
  polygon(ctx, light, [[0, -0.88 * k], [0.6 * k, -0.75 * k], [1 * k, 0], [0.3 * k, 0]]);
  polygon(ctx, snow, [
    [-0.82 * k, -0.55 * k],
    [-0.2 * k, -0.9 * k],
    [0.6 * k, -0.75 * k],
    [0.7 * k, -0.6 * k],
    [0.2 * k, -0.66 * k],
    [-0.3 * k, -0.6 * k],
  ]);
}

// ----- Coast -----

/** Leaning palm with a crown of fronds. */
function drawPalm(ctx, seed, [trunk, trunkLit, frond, frondLit]) {
  const h = 3.2 + seed * 1.6;
  const lean = (seed > 0.5 ? 1 : -1) * (0.4 + seed * 0.4);
  shadow(ctx, 0.9);

  ctx.lineCap = 'round';
  ctx.strokeStyle = trunk;
  ctx.lineWidth = 0.24;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(lean * 0.1, -h * 0.6, lean, -h);
  ctx.stroke();
  ctx.strokeStyle = trunkLit;
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.moveTo(0.06, 0);
  ctx.quadraticCurveTo(lean * 0.1 + 0.06, -h * 0.6, lean + 0.05, -h);
  ctx.stroke();

  // Fronds: curved leaves drooping from the crown
  const fronds = [-2.7, -2.2, -1.6, -1.1, -0.5, 0.05, 0.55];
  fronds.forEach((angle, i) => {
    const len = 1.3 + ((i * 37) % 5) * 0.08;
    const ex = lean + Math.cos(angle) * len;
    const ey = -h + Math.sin(angle) * len * 0.55 + len * 0.45;
    ctx.strokeStyle = i % 2 ? frond : frondLit;
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.moveTo(lean, -h);
    ctx.quadraticCurveTo(lean + Math.cos(angle) * len * 0.5, -h + Math.sin(angle) * len * 0.6 - 0.25, ex, ey);
    ctx.stroke();
  });
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.arc(lean, -h + 0.05, 0.14, 0, TAU);
  ctx.fill();
}

const PAINTERS = Object.freeze({
  cactus: drawCactus,
  shrub: drawShrub,
  stone: drawStone,
  post: drawPost,
  pine: drawPine,
  snowrock: drawSnowRock,
  palm: drawPalm,
});

/** True if every kind a map uses can be drawn (used by tests). */
export function hasPainter(kind) {
  return Object.hasOwn(PAINTERS, kind);
}

/** @param {import('../core/Renderer.js').Renderer} r */
export function drawScenery(r, prop, z) {
  const { ctx, map } = r;
  const x = prop.side * (C.ROAD_HALF_WIDTH + C.SHOULDER_WIDTH + prop.offset);
  const [sx, sy, s] = r.project(x, 0, z);
  shadowColor = `rgba(${map.shadow},.28)`;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(s, s);
  PAINTERS[prop.kind](ctx, prop.seed, map.palette[prop.kind]);
  ctx.restore();
}
