import { CONFIG as C } from '../config.js';

import { MAPS } from '../maps.js';
import { BG_PAD, paintBackground, seeded } from './background.js';

/** Closest distance in front of the camera that is drawn. */
export const NEAR_Z = 0.9;

const TAU = Math.PI * 2;
const PARALLAX = 8; // how far the background shifts as the camera moves

// Snowflakes: fixed random positions, animated with the clock.
const FLAKES = (() => {
  const rand = seeded(77);
  return Array.from({ length: 90 }, () => ({
    x: rand(),
    y: rand(),
    r: 0.8 + rand() * 1.8,
    speed: 0.08 + rand() * 0.12, // screen heights per second
    sway: 0.5 + rand() * 1.5,
  }));
})();

/**
 * Canvas pixels per screen point. Phones have dense screens (2-3x), so a low
 * cap made the game look soft; the slow-device quality step never drops below
 * one pixel per point.
 */
export function pixelRatio(width, height, quality = 1, dpr = globalThis.devicePixelRatio || 1) {
  const full = Math.min(dpr, C.MAX_PIXEL_RATIO);
  // Keep the pixel count near a laptop's so big screens stay smooth.
  const budget = Math.sqrt(C.PIXEL_BUDGET / (width * height));
  return Math.max(Math.min(1, dpr), Math.min(full, budget) * quality);
}

/**
 * Camera framing for a screen size. Wide screens keep the classic low camera;
 * tall (portrait) screens raise the camera and lift the horizon so the road,
 * not empty sky, fills the screen, with all three lanes still in view.
 */
export function frameView(width, height) {
  const portrait = height > width;
  const focal = portrait ? width * 0.6 : Math.min(width * 0.52, height * 0.6);
  const feetOffset = (C.CAMERA_HEIGHT * focal) / C.PLAYER_Z;
  let horizon = Math.min(height * 0.5, Math.max(height * 0.3, height * 0.86 - feetOffset));
  let camY = C.CAMERA_HEIGHT;
  if (portrait) {
    horizon = height * 0.36;
    const feetY = height * 0.83;
    camY = Math.min(C.MAX_CAMERA_HEIGHT, Math.max(C.CAMERA_HEIGHT, ((feetY - horizon) * C.PLAYER_Z) / focal));
  }
  return { focal, horizon, camY };
}

/**
 * Canvas setup, 3D → 2D projection and shared drawing helpers.
 *
 * The game is "pseudo-3D": every object has a world position
 * (x = sideways, y = height, z = distance from the camera).
 * project() divides by z, so distant things shrink toward the horizon.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.view = {
      width: 0,
      height: 0,
      focal: 1, // pixels per world unit at distance 1
      horizon: 0, // screen y of the horizon line
      camY: C.CAMERA_HEIGHT, // camera height; raised on tall phone screens
      camX: 0, // camera's sideways position
      resolution: 1,
      quality: 1, // 1 = full; lowered automatically on slow devices
    };

    // The background is drawn once into this offscreen canvas and copied
    // each frame with a single drawImage, far cheaper than redrawing it.
    this.bgCanvas = document.createElement('canvas');
    this.bgCtx = this.bgCanvas.getContext('2d', { alpha: false });
    this.backgroundDirty = true;
    this.hazeGradient = null;
    this.roadGradient = null;
    this.map = MAPS[0];

    this.resize();
    // The canvas box changes when the phone rotates or its browser bar hides.
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => this.resize()).observe(canvas);
    } else {
      window.addEventListener('resize', () => this.resize());
    }
  }

  // ---------- Setup ----------

  resize() {
    const v = this.view;
    // Size to the canvas's real box: on phones window.innerHeight lags behind
    // the browser bar sliding away, which left a black strip at the bottom.
    const box = this.canvas.getBoundingClientRect();
    v.width = Math.max(1, Math.round(box.width || window.innerWidth));
    v.height = Math.max(1, Math.round(box.height || window.innerHeight));
    v.resolution = pixelRatio(v.width, v.height, v.quality);
    this.canvas.width = Math.round(v.width * v.resolution);
    this.canvas.height = Math.round(v.height * v.resolution);
    this.ctx.setTransform(v.resolution, 0, 0, v.resolution, 0, 0);
    Object.assign(v, frameView(v.width, v.height));
    this.backgroundDirty = true;
  }

  /** Switches the visual theme; the backdrop is repainted on the next frame. */
  setMap(map) {
    this.map = map;
    this.backgroundDirty = true;
  }

  setQuality(quality) {
    if (quality === this.view.quality) return;
    this.view.quality = quality;
    this.resize();
  }

  // ---------- Geometry helpers ----------

  /** World point → [screenX, screenY, pixelsPerUnit]. */
  project(x, y, z) {
    const v = this.view;
    const s = v.focal / z;
    return [v.width / 2 + (x - v.camX) * s, v.horizon + (v.camY - y) * s, s];
  }

  polygon(points, color) {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  /** A flat rectangle lying on the ground, spanning x0..x1 and z0..z1. */
  groundQuad(x0, x1, z0, z1, color) {
    this.polygon(
      [this.project(x0, 0, z0), this.project(x1, 0, z0), this.project(x1, 0, z1), this.project(x0, 0, z1)],
      color,
    );
  }

  /** A solid 3D box: draws the visible side, top and front faces. */
  box(x, w, y0, y1, z, d, frontColor, topColor, sideColor) {
    const zBack = z + d / 2;
    if (zBack <= NEAR_Z) return;
    // A long box passing the camera is cut at the near plane, so its side
    // keeps sliding past instead of the whole box vanishing at once.
    const clipped = z - d / 2 < NEAR_Z;
    const zFront = Math.max(z - d / 2, NEAR_Z);
    const xl = x - w / 2;
    const xr = x + w / 2;
    const p = (px, py, pz) => this.project(px, py, pz);
    const fl = p(xl, y0, zFront), fr = p(xr, y0, zFront);
    const ftl = p(xl, y1, zFront), ftr = p(xr, y1, zFront);
    const bl = p(xl, y0, zBack), br = p(xr, y0, zBack);
    const btl = p(xl, y1, zBack), btr = p(xr, y1, zBack);

    if (xr < this.view.camX) this.polygon([fr, br, btr, ftr], sideColor);
    else if (xl > this.view.camX) this.polygon([fl, bl, btl, ftl], sideColor);
    if (y1 < this.view.camY) this.polygon([ftl, ftr, btr, btl], topColor);
    // Where the camera cuts through a passing box, cap it in its shaded side
    // colour so it reads as solid instead of showing the ground through it.
    this.polygon([fl, fr, ftr, ftl], clipped ? sideColor : frontColor);
  }

  groundShadow(x, z, radius, alpha = 0.32) {
    // A point at or behind the camera would project to a negative size,
    // and ctx.ellipse throws on a negative radius (which would stop the game loop).
    if (z < 0.9) return;
    const { ctx } = this;
    const [sx, sy, s] = this.project(x, 0, z);
    ctx.fillStyle = `rgba(${this.map.shadow},${alpha})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, radius * s, radius * 0.22 * s, 0, 0, TAU);
    ctx.fill();
  }

  // ---------- Background ----------

  buildBackground() {
    const { width: W, height: H, horizon: HOR, resolution } = this.view;
    const m = this.map;
    this.bgCanvas.width = Math.round((W + BG_PAD * 2) * resolution);
    this.bgCanvas.height = Math.round(H * resolution);
    this.bgCtx.setTransform(resolution, 0, 0, resolution, 0, 0);
    paintBackground(this.bgCtx, m, this.view);

    // Gradients used every frame are created once here.
    this.roadGradient = this.ctx.createLinearGradient(0, HOR, 0, H);
    this.roadGradient.addColorStop(0, m.road[0]);
    this.roadGradient.addColorStop(0.25, m.road[1]);
    this.roadGradient.addColorStop(1, m.road[2]);

    // Haze sits mostly below the horizon, hiding where the road ends.
    this.hazeGradient = this.ctx.createLinearGradient(0, HOR - H * 0.004, 0, HOR + H * 0.07);
    this.hazeGradient.addColorStop(0, `rgba(${m.haze},0)`);
    this.hazeGradient.addColorStop(0.2, `rgba(${m.haze},.55)`);
    this.hazeGradient.addColorStop(1, `rgba(${m.haze},0)`);

    this.backgroundDirty = false;
  }

  drawBackground() {
    if (this.backgroundDirty) this.buildBackground();
    const { width, height, camX } = this.view;
    this.ctx.drawImage(this.bgCanvas, -BG_PAD - camX * PARALLAX, 0, width + BG_PAD * 2, height);
  }

  // ---------- Road ----------

  drawRoad(distance) {
    const RW = C.ROAD_HALF_WIDTH;
    const SW = C.SHOULDER_WIDTH;
    const FAR = C.DRAW_DISTANCE;
    const half = C.LANE_WIDTH / 2;

    const m = this.map;

    // Shoulders and asphalt
    this.groundQuad(-RW - SW, -RW, 1, FAR, m.shoulder);
    this.groundQuad(RW, RW + SW, 1, FAR, m.shoulder);
    this.groundQuad(-RW, RW, 1, FAR, this.roadGradient);

    // Worn patches scroll toward the camera and sell the speed.
    for (let wz = Math.floor(distance / 8) * 8; wz < distance + FAR; wz += 8) {
      const z0 = Math.max(1, wz - distance);
      const z1 = wz + 3 - distance;
      if (z1 > 1) this.groundQuad(-RW, RW, z0, z1, 'rgba(0,0,0,.07)');
    }

    // Solid edge lines
    this.groundQuad(-RW + 0.12, -RW + 0.24, 1, FAR, m.edgeLine);
    this.groundQuad(RW - 0.24, RW - 0.12, 1, FAR, m.edgeLine);

    // Dashed lane lines
    for (let wz = Math.floor(distance / 5) * 5; wz < distance + FAR; wz += 5) {
      const z0 = Math.max(1, wz - distance);
      const z1 = wz + 2 - distance;
      if (z1 <= 1) continue;
      this.groundQuad(-half - 0.06, -half + 0.06, z0, z1, m.laneLine);
      this.groundQuad(half - 0.06, half + 0.06, z0, z1, m.laneLine);
    }

    const { ctx, view } = this;
    ctx.fillStyle = this.hazeGradient;
    ctx.fillRect(0, view.horizon - view.height * 0.004, view.width, view.height * 0.074);
  }

  /** Screen-space weather effects for the current map (snowfall). */
  drawWeather(clock) {
    if (this.map.weather !== 'snow') return;
    const { ctx, view } = this;
    const W = view.width;
    const H = view.height;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    for (const f of FLAKES) {
      const x = (((f.x * W + Math.sin(clock * f.sway + f.x * 20) * 18) % W) + W) % W;
      const y = (f.y * H + clock * f.speed * H) % H;
      ctx.moveTo(x + f.r, y);
      ctx.arc(x, y, f.r, 0, TAU);
    }
    ctx.fill();
  }

  /** Streaks radiating from the vanishing point; stronger at higher speed. */
  drawSpeedLines(intensity) {
    if (intensity <= 0.05) return;
    const { ctx, view } = this;
    const cx = view.width / 2;
    const cy = view.horizon;
    const reach = Math.hypot(view.width, view.height) * 0.5;
    ctx.strokeStyle = `rgba(255,244,230,${0.08 + 0.22 * intensity})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU;
      const r0 = reach * (0.6 + Math.random() * 0.3);
      const len = reach * (0.05 + 0.2 * intensity * Math.random());
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
    }
    ctx.stroke();
  }
}
