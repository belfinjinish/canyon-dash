/**
 * Map-specific obstacles:
 *   Canyon Sunset   — tumbleweed (bounces in its lane: jump it)
 *   Midnight Desert — oncoming truck (drives at you: change lane)
 *   Frost Pass      — ice patch (no crash, but you skid and can't steer)
 *   Palm Coast      — beach umbrella (canopy at head height: slide under)
 */
import { CONFIG as C } from '../config.js';

const TAU = Math.PI * 2;

// ---------- Tumbleweed ----------

// Tangle of twigs: [start angle, sweep, radius as a fraction of the ball]
const TWIGS = Array.from({ length: 30 }, (_, i) => [
  (i * 2.39996) % TAU, // golden-angle spread
  1.6 + ((i * 7) % 5) * 0.35,
  0.45 + ((i * 11) % 7) * 0.08,
]);

export function drawTumbleweed(r, e, z, clock) {
  const { ctx } = r;
  const phase = clock * 4.2 + e.wz;
  const bounce = Math.abs(Math.sin(phase)) * 0.18;
  const x = e.lane * C.LANE_WIDTH + Math.sin(clock * 1.3 + e.wz) * 0.25; // drifts in the wind
  const radius = 0.56;
  r.groundShadow(x, z, 0.6 * (1 - bounce), 0.32);

  const [sx, sy, s] = r.project(x, radius + bounce, z);
  const R = radius * s;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-clock * 5 - e.wz); // rolling toward the runner

  const core = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
  core.addColorStop(0, 'rgba(176,132,76,.75)');
  core.addColorStop(1, 'rgba(92,64,34,.55)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.9, 0, TAU);
  ctx.fill();

  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? '#c9a066' : '#6e4e2c';
    ctx.lineWidth = Math.max(1, s * (pass ? 0.035 : 0.055));
    ctx.beginPath();
    TWIGS.forEach(([a, sweep, f], i) => {
      if (i % 2 !== pass) return;
      const rr = R * f;
      const cx = Math.cos(a) * (R - rr);
      const cy = Math.sin(a) * (R - rr);
      ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      ctx.arc(cx, cy, rr, a, a + sweep);
    });
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Ice patch ----------

// Outline of the patch: [x, z] in lane units, slightly irregular
const ICE_SHAPE = [
  [-0.95, -0.4], [-0.6, -0.5], [0, -0.47], [0.7, -0.5], [0.98, -0.25],
  [0.92, 0.2], [1, 0.45], [0.4, 0.5], [-0.3, 0.46], [-0.9, 0.5], [-1, 0.1],
];

export function drawIce(r, e, z, clock) {
  const { ctx } = r;
  const x = e.lane * C.LANE_WIDTH;
  const P = (px, pz) => r.project(x + px, 0.005, Math.max(1, z + pz * e.depth));
  const pts = ICE_SHAPE.map(([px, pz]) => P(px, pz));

  const near = P(0, -0.5);
  const far = P(0, 0.5);
  const g = ctx.createLinearGradient(0, far[1], 0, near[1]);
  g.addColorStop(0, 'rgba(214,240,255,.9)');
  g.addColorStop(1, 'rgba(150,205,240,.85)');
  r.polygon(pts, g);
  ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.lineWidth = Math.max(1, near[2] * 0.03);
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.stroke();

  // Cracks and shine streaks
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath();
  for (const [ax, az, bx, bz] of [[-0.6, -0.2, -0.1, 0.25], [0.2, -0.3, 0.7, 0.1], [-0.2, 0.05, 0.25, 0.35]]) {
    const a = P(ax, az);
    const b = P(bx, bz);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();

  // Twinkling glints
  for (const [gx, gz, t] of [[-0.5, 0.1, 0], [0.45, -0.15, 2.1], [0.1, 0.3, 4.2]]) {
    const a = 0.5 + 0.5 * Math.sin(clock * 4 + t + e.wz);
    if (a < 0.4) continue;
    const [px, py, s] = P(gx, gz);
    const len = s * 0.12 * a;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.moveTo(px - len, py);
    ctx.lineTo(px + len, py);
    ctx.moveTo(px, py - len * 0.6);
    ctx.lineTo(px, py + len * 0.6);
    ctx.stroke();
  }
}

// ---------- Beach umbrella ----------

const UMBRELLAS = [
  ['#ff5d5d', '#fff4e0'],
  ['#1fa6b8', '#fff4e0'],
  ['#ffb02e', '#fff4e0'],
];

export function drawUmbrella(r, e, z) {
  const { ctx } = r;
  const x = e.lane * C.LANE_WIDTH;
  const [stripe, white] = UMBRELLAS[Math.abs(Math.floor(e.wz)) % UMBRELLAS.length];
  r.groundShadow(x, z + 0.3, 1.2, 0.25);
  const P = (px, py) => r.project(x + px, py, z);
  const s = P(0, 0)[2];

  // Pole, leaning in from the edge of the lane, with a little sand mound
  const base = P(1.0, 0);
  const top = P(0.12, 2.0);
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.lineTo(top[0], top[1]);
  ctx.stroke();
  ctx.fillStyle = '#d9b77f';
  ctx.beginPath();
  ctx.ellipse(base[0], base[1], s * 0.25, s * 0.07, 0, Math.PI, 0);
  ctx.fill();

  // Canopy: striped dome, tilted, lowest edge just above sliding height
  const apex = P(0.05, 2.15);
  const rim = (t) => {
    // t from 0 (left) to 1 (right) along the rim
    const px = -1.2 + 2.4 * t;
    const py = C.BEAM_CLEARANCE + 0.08 + t * 0.22 + Math.sin(t * Math.PI) * 0.18;
    return P(px, py);
  };
  // Control point that bows each rib up and out from the straight apex-rim line
  const ribControl = (t) => {
    const px = -1.2 + 2.4 * t;
    return P(px * 0.82, 2.0 - Math.abs(px) * 0.2 + t * 0.12);
  };
  const PANELS = 6;
  for (let i = 0; i < PANELS; i++) {
    const a = rim(i / PANELS);
    const b = rim((i + 1) / PANELS);
    const mid = rim((i + 0.5) / PANELS);
    const ca = ribControl(i / PANELS);
    const cb = ribControl((i + 1) / PANELS);
    ctx.fillStyle = i % 2 ? white : stripe;
    ctx.beginPath();
    ctx.moveTo(apex[0], apex[1]);
    ctx.quadraticCurveTo(ca[0], ca[1], a[0], a[1]); // ribs bow outward: a dome
    ctx.quadraticCurveTo(mid[0], mid[1] + s * 0.12, b[0], b[1]); // scalloped edge
    ctx.quadraticCurveTo(cb[0], cb[1], apex[0], apex[1]);
    ctx.fill();
  }
  // Shading on the right side and a top knob
  const shade = ctx.createLinearGradient(rim(0)[0], 0, rim(1)[0], 0);
  shade.addColorStop(0, 'rgba(255,255,255,.12)');
  shade.addColorStop(1, 'rgba(0,0,0,.22)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(apex[0], apex[1]);
  const left = ribControl(0);
  const right = ribControl(1);
  const l = rim(0);
  const rr = rim(1);
  ctx.quadraticCurveTo(left[0], left[1], l[0], l[1]);
  for (let i = 1; i <= 12; i++) {
    const p = rim(i / 12);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.lineTo(rr[0], rr[1]);
  ctx.quadraticCurveTo(right[0], right[1], apex[0], apex[1]);
  ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.arc(apex[0], apex[1], Math.max(1, s * 0.05), 0, TAU);
  ctx.fill();
}

// ---------- Oncoming truck ----------

const CABS = [
  { front: '#c8452f', top: '#de5a43', side: '#8c2f20' },
  { front: '#2f5d8c', top: '#3f74a8', side: '#1f3f60' },
  { front: '#d9d4c8', top: '#eeeae0', side: '#9e998d' },
];
const BOX = { front: '#c9c4ba', top: '#dcd8ce', side: '#8f8a80' };

export function drawTruck(r, e, z, clock) {
  const { ctx } = r;
  const x = e.lane * C.LANE_WIDTH;
  const cab = CABS[(e.tint ?? 0) % CABS.length];
  const zFront = z - e.depth / 2;
  const nearCamera = zFront < 0.9; // nose already past the camera: only the side is still visible

  // Headlight beams on the road in front of it
  if (!nearCamera && (e.driving || r.map.id === 'night')) {
    const beam = [r.project(x - 0.7, 0, zFront), r.project(x + 0.7, 0, zFront), r.project(x + 1.6, 0, Math.max(1, zFront - 9)), r.project(x - 1.6, 0, Math.max(1, zFront - 9))];
    const g = ctx.createLinearGradient(0, beam[0][1], 0, beam[2][1]);
    g.addColorStop(0, 'rgba(255,240,190,.35)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    r.polygon(beam, g);
    ctx.restore();
  }

  r.groundShadow(x, z, 1.3, 0.4);
  // Cargo box behind, cab in front (drawn far to near)
  r.box(x, 1.95, 0.55, 2.75, z + 0.7, e.depth - 1.4, BOX.front, BOX.top, BOX.side);
  r.box(x, 1.9, 0.45, 2.15, zFront + 0.7, 1.4, cab.front, cab.top, cab.side);
  if (nearCamera) return; // the rest is detail on the front face

  const P = (px, py) => r.project(x + px, py, zFront);
  const s = P(0, 0)[2];

  // Windscreen with a reflection
  r.polygon([P(-0.82, 2.02), P(0.82, 2.02), P(0.86, 1.4), P(-0.86, 1.4)], '#1d2a3a');
  r.polygon([P(-0.6, 2.0), P(-0.3, 2.0), P(-0.55, 1.42), P(-0.85, 1.42)], 'rgba(255,255,255,.14)');
  // Grille and bumper
  r.polygon([P(-0.5, 1.25), P(0.5, 1.25), P(0.5, 0.7), P(-0.5, 0.7)], '#2a2628');
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    const a = P(-0.5, 1.25 - i * 0.11);
    const b = P(0.5, 1.25 - i * 0.11);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  r.polygon([P(-0.98, 0.62), P(0.98, 0.62), P(0.98, 0.4), P(-0.98, 0.4)], '#3a3638');
  // Wheels
  ctx.fillStyle = '#141113';
  for (const wx of [-0.78, 0.78]) {
    const a = P(wx - 0.18, 0.45);
    const b = P(wx + 0.18, 0);
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }

  // Headlights: glow pulses a little while it drives
  const glow = e.driving ? 1 + Math.sin(clock * 20) * 0.08 : 0.85;
  for (const lx of [-0.72, 0.72]) {
    const [hx, hy] = P(lx, 0.95);
    const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, s * 0.9 * glow);
    g.addColorStop(0, 'rgba(255,250,225,.95)');
    g.addColorStop(0.15, 'rgba(255,240,190,.55)');
    g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hx, hy, s * 0.9 * glow, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(hx, hy, Math.max(1, s * 0.11), 0, TAU);
    ctx.fill();
  }
  // Amber roof lights
  ctx.fillStyle = '#ffb02e';
  for (const lx of [-0.5, 0, 0.5]) {
    const [ax, ay] = P(lx, 2.12);
    ctx.fillRect(ax - s * 0.05, ay - s * 0.03, s * 0.1, s * 0.06);
  }
}
