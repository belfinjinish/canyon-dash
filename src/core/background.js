/**
 * Paints a map's static backdrop (sky, stars, sun or moon, clouds, mountain
 * ranges and ground) into a canvas. The Renderer calls this once per map or
 * resize and caches the result, so none of it is redrawn every frame.
 */
const TAU = Math.PI * 2;

/** Extra width on each side, so the backdrop can shift for parallax. */
export const BG_PAD = 40;

/** Small deterministic random generator: the same map always looks the same. */
export function seeded(seed) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

// ---------- Mountain shapes ----------
// Points are [x 0..1 across the screen, height as a fraction of screen height].

function mesaShape({ seed, base, amp }) {
  const rand = seeded(seed);
  const pts = [];
  let x = -0.3;
  while (x < 1.3) {
    const w = 0.05 + rand() * 0.16;
    const h = base + rand() * amp;
    pts.push([x, h * 0.2], [x + 0.018, h * 0.92], [x + 0.03, h], [x + w - 0.03, h], [x + w - 0.012, h * 0.9], [x + w, h * 0.2]);
    x += w + rand() * 0.06;
  }
  return { pts, peaks: [] };
}

function peakShape({ seed, base, amp }) {
  const rand = seeded(seed);
  const pts = [];
  const peaks = [];
  let x = -0.3;
  let valley = base * 0.3;
  pts.push([x, valley]);
  while (x < 1.3) {
    const w = 0.05 + rand() * 0.12;
    const h = base + rand() * amp;
    const next = base * 0.2 + rand() * base * 0.4;
    peaks.push({ x: x + w / 2, h, lx: x, lh: valley, rx: x + w, rh: next });
    pts.push([x + w / 2, h], [x + w, next]);
    x += w;
    valley = next;
  }
  return { pts, peaks };
}

function hillShape({ seed, base, amp }) {
  const rand = seeded(seed);
  const pts = [];
  for (let x = -0.3; x <= 1.4; x += 0.06 + rand() * 0.09) pts.push([x, base + rand() * amp]);
  return { pts, peaks: [] };
}

const SHAPES = { mesa: mesaShape, peaks: peakShape, hills: hillShape };
const shapeCache = new Map();

function shapeFor(range) {
  const key = `${range.shape}:${range.seed}:${range.base}:${range.amp}`;
  if (!shapeCache.has(key)) shapeCache.set(key, SHAPES[range.shape](range));
  return shapeCache.get(key);
}

// ---------- Painting ----------

function paintRange(ctx, range, W, H, HOR, BW) {
  const { pts, peaks } = shapeFor(range);
  const X = (x) => BG_PAD + x * W;
  const Y = (h) => HOR - h * H;

  ctx.fillStyle = range.color;
  ctx.beginPath();
  ctx.moveTo(0, HOR + 2);
  if (range.shape === 'hills') {
    // Smooth curve through the midpoints between control points
    ctx.lineTo(X(pts[0][0]), Y(pts[0][1]));
    for (let i = 1; i < pts.length; i++) {
      const [px, ph] = pts[i - 1];
      const [cx, ch] = pts[i];
      ctx.quadraticCurveTo(X(px), Y(ph), X((px + cx) / 2), Y((ph + ch) / 2));
    }
  } else {
    for (const [x, h] of pts) ctx.lineTo(X(x), Y(h));
  }
  ctx.lineTo(BW, HOR + 2);
  ctx.closePath();
  ctx.fill();

  // Snowcaps: the top third of each peak, with a jagged lower edge
  if (range.snow) {
    ctx.fillStyle = range.snow;
    for (const p of peaks) {
      const top = [X(p.x), Y(p.h)];
      const left = [X(p.x + (p.lx - p.x) * 0.32), Y(p.h + (p.lh - p.h) * 0.32)];
      const right = [X(p.x + (p.rx - p.x) * 0.32), Y(p.h + (p.rh - p.h) * 0.32)];
      ctx.beginPath();
      ctx.moveTo(top[0], top[1]);
      ctx.lineTo(right[0], right[1]);
      ctx.lineTo(top[0] + (right[0] - top[0]) * 0.4, right[1] - (right[1] - top[1]) * 0.25);
      ctx.lineTo(top[0], Math.max(left[1], right[1]) - (Math.max(left[1], right[1]) - top[1]) * 0.1);
      ctx.lineTo(top[0] - (top[0] - left[0]) * 0.45, left[1] - (left[1] - top[1]) * 0.2);
      ctx.lineTo(left[0], left[1]);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function paintBody(ctx, body, W, H, HOR, BW) {
  const sx = BG_PAD + W * body.x;
  const sy = HOR - H * body.y;
  const r = Math.min(W, H) * body.r;

  let g = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 7);
  g.addColorStop(0, `rgba(${body.glow},.5)`);
  g.addColorStop(0.4, `rgba(${body.glow},.14)`);
  g.addColorStop(1, `rgba(${body.glow},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BW, HOR);

  g = ctx.createRadialGradient(sx, sy - r * 0.3, 0, sx, sy, r);
  g.addColorStop(0, body.core);
  g.addColorStop(1, body.rim);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, TAU);
  ctx.fill();

  if (body.kind === 'moon') {
    ctx.fillStyle = 'rgba(120,125,170,.22)';
    for (const [dx, dy, cr] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.4, 0.12]]) {
      ctx.beginPath();
      ctx.arc(sx + dx * r, sy + dy * r, cr * r, 0, TAU);
      ctx.fill();
    }
  }
}

function paintClouds(ctx, clouds, W, H, HOR, BW, rand) {
  const [a0, a1] = clouds.alpha;
  for (let i = 0; i < clouds.count; i++) {
    const alpha = a0 + rand() * (a1 - a0);
    ctx.fillStyle = `rgba(${clouds.color},${alpha.toFixed(2)})`;
    const cx = rand() * BW;
    if (clouds.shape === 'puff') {
      const cy = HOR * (0.15 + rand() * 0.45);
      const size = H * (0.025 + rand() * 0.02);
      for (const [dx, dy, k] of [[-1.2, 0.3, 0.8], [0, 0, 1.15], [1.1, 0.25, 0.9], [2, 0.45, 0.6], [-2, 0.5, 0.55]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * size, cy + dy * size, size * k, 0, TAU);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, HOR * (0.22 + rand() * 0.5), W * (0.1 + rand() * 0.18), 1.5 + rand() * H * 0.006, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** Paints the whole backdrop for `map` into `ctx` (already scaled to CSS pixels). */
export function paintBackground(ctx, map, { width: W, height: H, horizon: HOR }) {
  const BW = W + BG_PAD * 2;
  const rand = seeded(11);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, HOR);
  for (const [at, color] of map.sky) sky.addColorStop(at, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, BW, HOR + 1);

  // Stars (brighter near the top)
  for (let i = 0; i < map.stars; i++) {
    const y = rand() * rand() * HOR * 0.9;
    const size = rand() < 0.12 ? 1.8 : 1;
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + rand() * 0.65).toFixed(2)})`;
    ctx.fillRect(rand() * BW, y, size, size);
  }

  paintBody(ctx, map.body, W, H, HOR, BW);
  paintClouds(ctx, map.clouds, W, H, HOR, BW, rand);
  for (const range of map.ranges) paintRange(ctx, range, W, H, HOR, BW);

  // Ground with a little texture
  const ground = ctx.createLinearGradient(0, HOR, 0, H);
  ground.addColorStop(0, map.ground[0]);
  ground.addColorStop(0.4, map.ground[1]);
  ground.addColorStop(1, map.ground[2]);
  ctx.fillStyle = ground;
  ctx.fillRect(0, HOR, BW, H - HOR);
  for (let i = 0; i < 600; i++) {
    const t = rand();
    const size = 0.6 + t * 2.4;
    ctx.fillStyle = map.speckle[rand() < 0.5 ? 0 : 1];
    ctx.fillRect(rand() * BW, HOR + t * t * (H - HOR), size * 1.8, size * 0.6);
  }
}
