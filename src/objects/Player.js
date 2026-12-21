import { CONFIG as C } from '../config.js';
import { buildLook } from '../store/catalog.js';

const TAU = Math.PI * 2;
const SHADOW = 'rgba(40,16,14,.38)';

/** Draws a limb segment as a thick rounded line. */
function limb(ctx, a, b, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

// ---------- Running gait ----------
// Limbs are solved in a side-on plane (depth = forward/back, height), then
// shown from behind: things further ahead sit a little higher on screen.

const THIGH = 0.5;
const SHIN = 0.5;
const HIP_HEIGHT = 0.95;
const DEPTH_TO_SCREEN = 0.18; // how much "further ahead" lifts a point on screen
const STANCE = 0.38; // share of each leg's cycle with the foot on the ground

/** Stride frequency rises with speed: about 2.7 steps/s jogging, 3.6 sprinting. */
export function stepsPerSecond(speed) {
  return 2.4 + Math.max(0, speed) * 0.033;
}

const smooth = (t) => (1 - Math.cos(Math.PI * t)) / 2;

/**
 * Where one foot is at leg phase u (0..1): stance then swing.
 * @returns {{depth: number, height: number}} relative to the ground under the hip
 */
export function footAt(u) {
  if (u < STANCE) {
    // Planted: the foot slides backward under the body as we run over it
    return { depth: 0.22 - (u / STANCE) * 0.52, height: 0 };
  }
  const w = (u - STANCE) / (1 - STANCE);
  return {
    // Swing: heel kicks up behind first, then the leg reaches forward again
    depth: -0.3 + 0.52 * smooth(w),
    height: 0.58 * Math.sin(Math.PI * Math.pow(w, 0.65)),
  };
}

/** Two-bone IK: knee position for a hip and a foot, knee bending forward. */
function solveKnee(hipD, hipH, footD, footH) {
  let dx = footD - hipD;
  let dy = footH - hipH;
  let dist = Math.hypot(dx, dy);
  const reach = THIGH + SHIN - 0.001;
  if (dist > reach) {
    // Leg fully straight: pull the foot in
    dx *= reach / dist;
    dy *= reach / dist;
    footD = hipD + dx;
    footH = hipH + dy;
    dist = reach;
  }
  const a = Math.acos((THIGH * THIGH + dist * dist - SHIN * SHIN) / (2 * THIGH * dist));
  const base = Math.atan2(dy, dx);
  const angle = base + a; // rotate toward forward (+depth)
  return {
    knee: { depth: hipD + Math.cos(angle) * THIGH, height: hipH + Math.sin(angle) * THIGH },
    foot: { depth: footD, height: footH },
  };
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function drawTorso(ctx, c, shoulderY, hipY) {
  ctx.fillStyle = c.hoodie;
  ctx.beginPath();
  ctx.moveTo(-0.27, shoulderY + 0.03);
  ctx.quadraticCurveTo(0, shoulderY - 0.07, 0.27, shoulderY + 0.03);
  ctx.lineTo(0.21, hipY + 0.06);
  ctx.quadraticCurveTo(0, hipY + 0.11, -0.21, hipY + 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.hoodieShade;
  ctx.fillRect(-0.21, hipY - 0.02, 0.42, 0.08); // waistband
  ctx.beginPath(); // shaded left side
  ctx.moveTo(-0.27, shoulderY + 0.03);
  ctx.lineTo(-0.21, hipY + 0.06);
  ctx.lineTo(-0.13, hipY + 0.06);
  ctx.lineTo(-0.17, shoulderY + 0.02);
  ctx.closePath();
  ctx.fill();

  if (c.trim) {
    // Track-suit side panels
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-0.26, shoulderY + 0.06);
    ctx.lineTo(-0.21, hipY + 0.02);
    ctx.lineTo(-0.18, hipY + 0.02);
    ctx.lineTo(-0.225, shoulderY + 0.06);
    ctx.closePath();
    ctx.moveTo(0.26, shoulderY + 0.06);
    ctx.lineTo(0.21, hipY + 0.02);
    ctx.lineTo(0.18, hipY + 0.02);
    ctx.lineTo(0.225, shoulderY + 0.06);
    ctx.closePath();
    ctx.fill();
  }
  if (c.number) {
    // Back number. Drawn at 100x then scaled down: tiny canvas font sizes render poorly.
    ctx.save();
    ctx.translate(0, hipY - 0.03); // below the hood
    ctx.scale(0.01, 0.01);
    ctx.fillStyle = c.print;
    ctx.font = 'italic 800 20px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.number, 0, 0);
    ctx.restore();
  }
}

/** Arm or leg stripe for track suits. */
function trimLine(ctx, c, a, b) {
  if (c.trim) limb(ctx, a, b, 0.035, c.trim);
}

// ---------- Hats ----------

/**
 * Draws a hat on a head centred at headY. Shapes are symmetric, so one
 * painter serves both views; only the cap's visor and strap swap sides.
 * @param {{style: string, color: string, shade: string, accent: string}} hat
 * @param {boolean} front true when the runner faces the camera
 */
function drawHat(ctx, hat, headY, front) {
  const { style, color, shade, accent } = hat;
  const y = headY;
  if (style === 'cap' || style === 'backcap') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, y - 0.055, 0.162, 0.125, 0, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; // panel seams
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    for (const x of [-0.09, 0, 0.09]) {
      ctx.moveTo(0, y - 0.178);
      ctx.quadraticCurveTo(x * 0.6, y - 0.14, x, y - 0.065);
    }
    ctx.stroke();
    ellipse(ctx, 0, y - 0.178, 0.016, 0.01, shade); // button
    ctx.fillStyle = shade;
    ctx.fillRect(-0.162, y - 0.072, 0.324, 0.018); // band
    const visorTowardUs = (style === 'cap') === front;
    if (visorTowardUs) {
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(-0.18, y - 0.064);
      ctx.quadraticCurveTo(0, y + 0.04, 0.18, y - 0.064);
      ctx.quadraticCurveTo(0, y - 0.03, -0.18, y - 0.064);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; // visor edge catching the light
      ctx.lineWidth = 0.006;
      ctx.beginPath();
      ctx.moveTo(-0.17, y - 0.058);
      ctx.quadraticCurveTo(0, y + 0.035, 0.17, y - 0.058);
      ctx.stroke();
    } else {
      // Strap opening at the back
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath();
      ctx.ellipse(0, y - 0.064, 0.045, 0.03, 0, Math.PI, TAU);
      ctx.fill();
      limb(ctx, [-0.045, y - 0.066], [0.045, y - 0.066], 0.012, shade);
    }
  } else if (style === 'beanie') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, y - 0.06, 0.166, 0.165, 0, Math.PI, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.1)'; // knit ribs
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) {
      ctx.moveTo(x, y - 0.08);
      ctx.lineTo(x * 0.8, y - 0.2 + Math.abs(x) * 0.5);
    }
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-0.145, y - 0.145, 0.29, 0.022); // stripe
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.roundRect(-0.174, y - 0.09, 0.348, 0.062, 0.02); // folded cuff
    ctx.fill();
    ellipse(ctx, 0, y - 0.235, 0.047, 0.042, accent); // pom-pom
    ellipse(ctx, -0.012, y - 0.247, 0.018, 0.014, 'rgba(255,255,255,.4)');
  } else if (style === 'bucket') {
    ellipse(ctx, 0, y - 0.055, 0.235, 0.065, shade); // brim, far half
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-0.15, y - 0.06);
    ctx.lineTo(-0.13, y - 0.19);
    ctx.quadraticCurveTo(0, y - 0.225, 0.13, y - 0.19);
    ctx.lineTo(0.15, y - 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.fillRect(-0.147, y - 0.1, 0.294, 0.03); // band
    ctx.fillStyle = color; // brim, near half
    ctx.beginPath();
    ctx.ellipse(0, y - 0.055, 0.235, 0.065, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.15)';
    ctx.lineWidth = 0.005;
    ctx.beginPath();
    ctx.ellipse(0, y - 0.05, 0.215, 0.055, 0, 0.1, Math.PI - 0.1); // stitching
    ctx.stroke();
  } else if (style === 'cowboy') {
    ctx.fillStyle = color;
    ctx.beginPath(); // crown with a pinched top
    ctx.moveTo(-0.13, y - 0.07);
    ctx.lineTo(-0.12, y - 0.24);
    ctx.quadraticCurveTo(-0.06, y - 0.275, 0, y - 0.24);
    ctx.quadraticCurveTo(0.06, y - 0.275, 0.12, y - 0.24);
    ctx.lineTo(0.13, y - 0.07);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    ctx.fillRect(0.04, y - 0.25, 0.09, 0.18); // shaded side of the crown
    ctx.fillStyle = accent;
    ctx.fillRect(-0.13, y - 0.115, 0.26, 0.032); // hat band
    ctx.fillStyle = color;
    ctx.beginPath(); // wide brim curling up at the sides
    ctx.moveTo(-0.31, y - 0.13);
    ctx.quadraticCurveTo(-0.25, y - 0.04, 0, y - 0.045);
    ctx.quadraticCurveTo(0.25, y - 0.04, 0.31, y - 0.13);
    ctx.quadraticCurveTo(0.22, y - 0.075, 0, y - 0.088);
    ctx.quadraticCurveTo(-0.22, y - 0.075, -0.31, y - 0.13);
    ctx.fill();
    ctx.strokeStyle = shade;
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.moveTo(-0.3, y - 0.125);
    ctx.quadraticCurveTo(-0.25, y - 0.045, 0, y - 0.048);
    ctx.quadraticCurveTo(0.25, y - 0.045, 0.3, y - 0.125);
    ctx.stroke();
  } else if (style === 'crown') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-0.14, y - 0.105);
    ctx.lineTo(-0.15, y - 0.215);
    ctx.lineTo(-0.075, y - 0.155);
    ctx.lineTo(0, y - 0.245);
    ctx.lineTo(0.075, y - 0.155);
    ctx.lineTo(0.15, y - 0.215);
    ctx.lineTo(0.14, y - 0.105);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.14)';
    ctx.fillRect(0.03, y - 0.2, 0.11, 0.095); // shading
    ctx.fillStyle = shade;
    ctx.fillRect(-0.142, y - 0.13, 0.284, 0.028); // band
    for (const [x, yy] of [[-0.15, -0.218], [0, -0.25], [0.15, -0.218]]) ellipse(ctx, x, y + yy, 0.017, 0.017, color);
    ellipse(ctx, 0, y - 0.116, 0.02, 0.016, accent); // jewels
    ellipse(ctx, -0.085, y - 0.116, 0.012, 0.011, '#4fb0ff');
    ellipse(ctx, 0.085, y - 0.116, 0.012, 0.011, '#4fb0ff');
  }
}

/**
 * Head from behind, per hair style, then the hood on the upper back.
 * @param {number} swing -1..1, sways a ponytail with the stride
 */
function drawHead(ctx, c, headY, shoulderY, angle, swing = 0) {
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(angle);
  ctx.translate(0, -headY);
  ctx.fillStyle = c.skin;
  ctx.fillRect(-0.06, headY + 0.1, 0.12, Math.max(0.02, shoulderY - headY - 0.1)); // neck

  const style = c.hairStyle;
  if (style === 'robot') {
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.roundRect(-0.15, headY - 0.17, 0.3, 0.32, 0.09);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(-0.15, headY + 0.06, 0.3, 0.03); // panel seam
    ctx.fillStyle = c.accent;
    ctx.fillRect(-0.155, headY - 0.03, 0.31, 0.045); // glowing visor ring
    ellipse(ctx, -0.155, headY - 0.008, 0.035, 0.05, c.accent); // ear lights
    ellipse(ctx, 0.155, headY - 0.008, 0.035, 0.05, c.accent);
    if (!c.hat) {
      limb(ctx, [0.05, headY - 0.16], [0.09, headY - 0.3], 0.025, c.hair); // antenna
      ellipse(ctx, 0.09, headY - 0.31, 0.03, 0.03, c.accent);
    }
  } else {
    if (style !== 'bob') {
      ellipse(ctx, -0.15, headY + 0.02, 0.035, 0.055, c.skin); // ears
      ellipse(ctx, 0.15, headY + 0.02, 0.035, 0.055, c.skin);
    }
    if (style === 'buzz') {
      ellipse(ctx, 0, headY, 0.15, 0.17, c.skin);
      ellipse(ctx, 0, headY - 0.025, 0.145, 0.135, c.hair); // close crop, skin at the nape
    } else if (style === 'bob') {
      ellipse(ctx, 0, headY + 0.01, 0.175, 0.18, c.hair);
      ctx.fillStyle = c.hair;
      ctx.fillRect(-0.175, headY + 0.01, 0.35, 0.1); // blunt cut
      if (!c.hat) limb(ctx, [-0.16, headY - 0.07], [0.16, headY - 0.07], 0.045, c.accent); // headband
    } else {
      ellipse(ctx, 0, headY, 0.15, 0.17, c.hair);
    }
    if (style === 'ponytail') {
      const tip = [swing * 0.09, headY + 0.36];
      limb(ctx, [0, headY + 0.02], [swing * 0.05, headY + 0.2], 0.1, c.hair);
      limb(ctx, [swing * 0.05, headY + 0.2], tip, 0.065, c.hair);
      ellipse(ctx, 0, headY + 0.03, 0.05, 0.03, c.accent); // hair tie
    } else if (style === 'buns' && !c.hat) {
      ellipse(ctx, -0.12, headY - 0.14, 0.075, 0.07, c.hair);
      ellipse(ctx, 0.12, headY - 0.14, 0.075, 0.07, c.hair);
    }
    ellipse(ctx, 0.05, headY - 0.07, 0.06, 0.04, 'rgba(255,255,255,.08)'); // hair sheen
  }
  if (c.hat) drawHat(ctx, c.hat, headY, false);
  ctx.restore();

  // Hood lying on the upper back, with a centre seam below it
  ctx.fillStyle = c.hoodieShade;
  ctx.beginPath();
  ctx.moveTo(-0.16, shoulderY - 0.02);
  ctx.quadraticCurveTo(0, shoulderY - 0.08, 0.16, shoulderY - 0.02);
  ctx.quadraticCurveTo(0.15, shoulderY + 0.2, 0, shoulderY + 0.24);
  ctx.quadraticCurveTo(-0.15, shoulderY + 0.2, -0.16, shoulderY - 0.02);
  ctx.fill();
  ctx.fillStyle = c.hoodie;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY + 0.06, 0.09, 0.1, 0, 0, TAU); // hood opening shadow edge
  ctx.fill();
  if (style === 'ponytail') {
    // Ponytail falls over the hood
    ctx.save();
    ctx.translate(0, headY);
    ctx.rotate(angle);
    ctx.translate(0, -headY);
    limb(ctx, [swing * 0.05, headY + 0.2], [swing * 0.09, headY + 0.36], 0.065, c.hair);
    ctx.restore();
  }
  if (!c.number) {
    ctx.fillStyle = 'rgba(0,0,0,.08)';
    ctx.fillRect(-0.008, shoulderY + 0.24, 0.016, 0.2);
  }
}

// ---------- Front view (store preview and portraits) ----------

function drawTorsoFront(ctx, c, shoulderY, hipY) {
  drawTorso(ctx, { ...c, number: null }, shoulderY, hipY);
  // Hood collar: a V around the neck
  ctx.fillStyle = c.hoodieShade;
  ctx.beginPath();
  ctx.moveTo(-0.17, shoulderY - 0.03);
  ctx.lineTo(0, shoulderY + 0.15);
  ctx.lineTo(0.17, shoulderY - 0.03);
  ctx.lineTo(0.1, shoulderY - 0.05);
  ctx.lineTo(0, shoulderY + 0.07);
  ctx.lineTo(-0.1, shoulderY - 0.05);
  ctx.closePath();
  ctx.fill();
  // Drawstrings
  const string = c.trim ?? c.print ?? '#ffffff';
  limb(ctx, [-0.045, shoulderY + 0.09], [-0.055, shoulderY + 0.25], 0.018, string);
  limb(ctx, [0.045, shoulderY + 0.09], [0.055, shoulderY + 0.25], 0.018, string);
  // Kangaroo pocket
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.beginPath();
  ctx.roundRect(-0.15, hipY - 0.2, 0.3, 0.15, 0.04);
  ctx.fill();
  if (c.number) {
    // Small chest number
    ctx.save();
    ctx.translate(0.12, shoulderY + 0.24);
    ctx.scale(0.01, 0.01);
    ctx.fillStyle = c.print;
    ctx.font = 'italic 800 11px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.number, 0, 0);
    ctx.restore();
  }
}

/** Upper half of the head in hair colour, closed by a fringe line. */
function hairCap(ctx, color, headY, fringe) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, headY - 0.01, 0.158, 0.165, 0, Math.PI, TAU);
  fringe();
  ctx.closePath();
  ctx.fill();
}

/**
 * Face and front hair, per hair style.
 * @param {boolean} blink eyes closed this frame
 */
export function drawFace(ctx, c, headY, shoulderY, angle = 0, swing = 0, blink = false) {
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(angle);
  ctx.translate(0, -headY);
  // Neck, with the chin's shadow at the top
  ctx.fillStyle = c.skin;
  ctx.fillRect(-0.068, headY + 0.1, 0.136, Math.max(0.02, shoulderY - headY - 0.08));
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.fillRect(-0.068, headY + 0.11, 0.136, 0.05);

  const style = c.hairStyle;
  if (style === 'robot') {
    if (!c.hat) {
      limb(ctx, [-0.05, headY - 0.16], [-0.09, headY - 0.3], 0.025, c.hair); // antenna
      ellipse(ctx, -0.09, headY - 0.31, 0.03, 0.03, c.accent);
    }
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.roundRect(-0.15, headY - 0.17, 0.3, 0.32, 0.09);
    ctx.fill();
    ellipse(ctx, -0.155, headY - 0.008, 0.035, 0.05, c.accent); // ear lights
    ellipse(ctx, 0.155, headY - 0.008, 0.035, 0.05, c.accent);
    ctx.fillStyle = '#0d1418'; // visor
    ctx.beginPath();
    ctx.roundRect(-0.12, headY - 0.07, 0.24, 0.1, 0.05);
    ctx.fill();
    for (const x of [-0.05, 0.05]) {
      if (blink) limb(ctx, [x - 0.025, headY - 0.02], [x + 0.025, headY - 0.02], 0.012, c.accent);
      else ellipse(ctx, x, headY - 0.02, 0.025, 0.022, c.accent);
    }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; // mouth grille
    for (const x of [-0.04, 0, 0.04]) ctx.fillRect(x - 0.008, headY + 0.065, 0.016, 0.04);
    if (c.hat) drawHat(ctx, c.hat, headY, true);
    ctx.restore();
    return;
  }

  // Hair behind the head
  if (style === 'bob') {
    ellipse(ctx, 0, headY + 0.01, 0.19, 0.195, c.hair);
    ctx.fillStyle = c.hair;
    ctx.fillRect(-0.19, headY + 0.01, 0.38, 0.135);
  } else if (style === 'ponytail') {
    limb(ctx, [0.11, headY - 0.06], [0.17 + swing * 0.04, headY + 0.24], 0.075, c.hair); // tail peeking out
  } else if (style === 'buns' && !c.hat) {
    ellipse(ctx, -0.12, headY - 0.16, 0.075, 0.07, c.hair);
    ellipse(ctx, 0.12, headY - 0.16, 0.075, 0.07, c.hair);
  }

  // Ears with an inner fold
  if (style !== 'bob') {
    for (const sgn of [-1, 1]) {
      ellipse(ctx, sgn * 0.145, headY + 0.01, 0.03, 0.05, c.skin);
      ellipse(ctx, sgn * 0.15, headY + 0.012, 0.013, 0.028, 'rgba(0,0,0,.16)');
    }
  }

  // Face: temples, cheekbones, a jaw that narrows to the chin
  const facePath = () => {
    ctx.beginPath();
    ctx.moveTo(0, headY - 0.17);
    ctx.bezierCurveTo(0.1, headY - 0.17, 0.145, headY - 0.1, 0.143, headY - 0.02);
    ctx.bezierCurveTo(0.142, headY + 0.06, 0.11, headY + 0.125, 0.05, headY + 0.155);
    ctx.quadraticCurveTo(0, headY + 0.175, -0.05, headY + 0.155);
    ctx.bezierCurveTo(-0.11, headY + 0.125, -0.142, headY + 0.06, -0.143, headY - 0.02);
    ctx.bezierCurveTo(-0.145, headY - 0.1, -0.1, headY - 0.17, 0, headY - 0.17);
    ctx.closePath();
  };
  ctx.fillStyle = c.skin;
  facePath();
  ctx.fill();

  // Hair on top, per style (also used for the shadow it casts)
  const cap = (color) => {
    if (style === 'short') {
      hairCap(ctx, color, headY, () => {
        ctx.lineTo(0.158, headY - 0.03);
        ctx.quadraticCurveTo(0.05, headY - 0.05, -0.02, headY - 0.105);
        ctx.quadraticCurveTo(-0.1, headY - 0.06, -0.158, headY - 0.02);
      });
    } else if (style === 'buzz') {
      hairCap(ctx, color, headY - 0.02, () => {
        ctx.lineTo(0.15, headY - 0.07);
        ctx.quadraticCurveTo(0, headY - 0.13, -0.15, headY - 0.07);
      });
    } else if (style === 'bob') {
      hairCap(ctx, color, headY, () => {
        ctx.lineTo(0.158, headY - 0.05);
        ctx.quadraticCurveTo(0, headY - 0.035, -0.158, headY - 0.05); // bangs
      });
    } else {
      // ponytail and buns: pulled back with a middle parting
      hairCap(ctx, color, headY, () => {
        ctx.lineTo(0.158, headY - 0.02);
        ctx.quadraticCurveTo(0.07, headY - 0.14, 0, headY - 0.125);
        ctx.quadraticCurveTo(-0.07, headY - 0.14, -0.158, headY - 0.02);
      });
    }
  };

  // Shading inside the face outline
  ctx.save();
  facePath();
  ctx.clip();
  let g = ctx.createLinearGradient(0.0, 0, 0.15, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.16)'); // turned-away side
  ctx.fillStyle = g;
  ctx.fillRect(-0.2, headY - 0.2, 0.4, 0.4);
  g = ctx.createRadialGradient(-0.04, headY - 0.06, 0, -0.04, headY - 0.06, 0.12);
  g.addColorStop(0, 'rgba(255,255,255,.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)'); // forehead light
  ctx.fillStyle = g;
  ctx.fillRect(-0.2, headY - 0.2, 0.4, 0.4);
  if (c.stubble) ellipse(ctx, 0, headY + 0.135, 0.12, 0.06, 'rgba(20,10,8,.14)');
  ctx.save();
  ctx.translate(0, 0.016);
  if (style !== 'buzz') cap('rgba(0,0,0,.14)'); // hair shadow on the forehead
  ctx.restore();
  ctx.restore();

  cap(c.hair);
  if (style !== 'buzz') {
    // A few lighter strands
    ctx.strokeStyle = 'rgba(255,255,255,.1)';
    ctx.lineWidth = 0.008;
    for (const [x0, x1] of [[-0.09, -0.03], [-0.02, 0.05], [0.05, 0.11]]) {
      ctx.beginPath();
      ctx.moveTo(x0, headY - 0.15);
      ctx.quadraticCurveTo((x0 + x1) / 2, headY - 0.17, x1, headY - 0.12);
      ctx.stroke();
    }
  }
  if (style === 'bob') {
    ctx.fillStyle = c.hair;
    ctx.beginPath(); // side strands framing the face, tapering at the ends
    ctx.roundRect(-0.19, headY - 0.05, 0.06, 0.19, [0, 0.01, 0.04, 0.03]);
    ctx.roundRect(0.13, headY - 0.05, 0.06, 0.19, [0.01, 0, 0.03, 0.04]);
    ctx.fill();
    if (!c.hat) limb(ctx, [-0.16, headY - 0.115], [0.16, headY - 0.115], 0.04, c.accent); // headband
  }
  if (style === 'ponytail') ellipse(ctx, 0.11, headY - 0.07, 0.028, 0.02, c.accent); // hair tie

  // Eyes: almond shape, iris, pupil, catchlight, lids
  const ey = headY + 0.005;
  for (const sgn of [-1, 1]) {
    const x = sgn * 0.056;
    const inner = x - sgn * 0.028;
    const outer = x + sgn * 0.028;
    const almond = () => {
      ctx.beginPath();
      ctx.moveTo(inner, ey + 0.002);
      ctx.quadraticCurveTo(x, ey - 0.029, outer, ey - 0.003);
      ctx.quadraticCurveTo(x, ey + 0.021, inner, ey + 0.002);
      ctx.closePath();
    };
    ctx.lineWidth = 0.004;
    ctx.strokeStyle = 'rgba(0,0,0,.14)'; // crease
    ctx.beginPath();
    ctx.moveTo(inner + sgn * 0.004, ey - 0.016);
    ctx.quadraticCurveTo(x, ey - 0.04, outer, ey - 0.017);
    ctx.stroke();
    if (blink) {
      ctx.strokeStyle = '#24160f';
      ctx.lineWidth = 0.007;
      ctx.beginPath();
      ctx.moveTo(inner, ey + 0.002);
      ctx.quadraticCurveTo(x, ey + 0.011, outer, ey - 0.002);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#f3ede6';
      almond();
      ctx.fill();
      ctx.save();
      almond();
      ctx.clip();
      ellipse(ctx, x, ey - 0.001, 0.0155, 0.0155, c.eyes);
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      ctx.lineWidth = 0.003;
      ctx.beginPath();
      ctx.arc(x, ey - 0.001, 0.0155, 0, TAU);
      ctx.stroke();
      ellipse(ctx, x, ey - 0.001, 0.0068, 0.0068, '#0b0706');
      ctx.fillStyle = 'rgba(0,0,0,.1)'; // soft upper lid shadow on the eye
      ctx.fillRect(x - 0.03, ey - 0.03, 0.06, 0.017);
      ctx.restore();
      ellipse(ctx, x + 0.006, ey - 0.007, 0.004, 0.004, '#ffffff');
      ctx.strokeStyle = '#24160f'; // upper lid line
      ctx.lineWidth = 0.0075;
      ctx.beginPath();
      ctx.moveTo(inner, ey + 0.002);
      ctx.quadraticCurveTo(x, ey - 0.029, outer, ey - 0.003);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.12)'; // lower lid
      ctx.lineWidth = 0.004;
      ctx.beginPath();
      ctx.moveTo(inner + sgn * 0.004, ey + 0.006);
      ctx.quadraticCurveTo(x, ey + 0.02, outer - sgn * 0.002, ey + 0.001);
      ctx.stroke();
    }
    if (c.lashes) limb(ctx, [outer, ey - 0.003], [outer + sgn * 0.01, ey - 0.012], 0.005, '#24160f');

    // Brow: thick at the inner end, tapering outward
    const by = headY - 0.045;
    ctx.fillStyle = c.brow;
    ctx.beginPath();
    ctx.moveTo(x - sgn * 0.03, by + 0.003);
    ctx.quadraticCurveTo(x + sgn * 0.006, by - 0.02, x + sgn * 0.036, by + 0.004);
    ctx.quadraticCurveTo(x + sgn * 0.006, by - 0.006, x - sgn * 0.03, by + 0.014);
    ctx.closePath();
    ctx.fill();

    ellipse(ctx, sgn * 0.088, headY + 0.065, 0.028, 0.016, 'rgba(255,110,90,.1)'); // cheek
  }

  // Nose: shaded bridge, rounded tip, nostrils
  limb(ctx, [0.012, headY + 0.005], [0.017, headY + 0.05], 0.01, 'rgba(0,0,0,.09)');
  ellipse(ctx, 0, headY + 0.06, 0.022, 0.015, 'rgba(0,0,0,.06)');
  ellipse(ctx, -0.004, headY + 0.052, 0.008, 0.006, 'rgba(255,255,255,.16)');
  for (const sgn of [-1, 1]) ellipse(ctx, sgn * 0.011, headY + 0.067, 0.0065, 0.0035, 'rgba(40,15,10,.4)');
  ctx.strokeStyle = 'rgba(0,0,0,.14)';
  ctx.lineWidth = 0.005;
  ctx.beginPath();
  ctx.moveTo(-0.024, headY + 0.06);
  ctx.quadraticCurveTo(-0.02, headY + 0.072, -0.013, headY + 0.071);
  ctx.moveTo(0.024, headY + 0.06);
  ctx.quadraticCurveTo(0.02, headY + 0.072, 0.013, headY + 0.071);
  ctx.stroke();

  // Lips: darker upper lip with a cupid's bow, fuller lower lip, soft smile
  const my = headY + 0.106;
  ctx.fillStyle = c.lipsDark;
  ctx.beginPath();
  ctx.moveTo(-0.044, my - 0.003);
  ctx.quadraticCurveTo(-0.02, my - 0.017, -0.006, my - 0.013);
  ctx.quadraticCurveTo(0, my - 0.009, 0.006, my - 0.013);
  ctx.quadraticCurveTo(0.02, my - 0.017, 0.044, my - 0.003);
  ctx.quadraticCurveTo(0, my + 0.004, -0.044, my - 0.003);
  ctx.fill();
  ctx.fillStyle = c.lips;
  ctx.beginPath();
  ctx.moveTo(-0.038, my);
  ctx.quadraticCurveTo(0, my + 0.03, 0.038, my);
  ctx.quadraticCurveTo(0, my + 0.006, -0.038, my);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,20,15,.6)';
  ctx.lineWidth = 0.005;
  ctx.beginPath();
  ctx.moveTo(-0.046, my - 0.006);
  ctx.quadraticCurveTo(0, my + 0.007, 0.046, my - 0.006);
  ctx.stroke();
  ellipse(ctx, 0, my + 0.013, 0.013, 0.004, 'rgba(255,255,255,.2)');
  ellipse(ctx, 0, my + 0.035, 0.02, 0.006, 'rgba(0,0,0,.08)'); // under the lower lip

  if (c.hat) drawHat(ctx, c.hat, headY, true);
  ctx.restore();
}

/** Head-and-shoulders portrait for the store list, sized to `size` px. */
export function drawPortrait(ctx, look, size) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.translate(size / 2, size * 0.48);
  const scale = size / 0.46;
  ctx.scale(scale, scale);
  const shoulderY = 0.24;
  ctx.fillStyle = look.hoodie;
  ctx.beginPath();
  ctx.ellipse(0, shoulderY + 0.16, 0.3, 0.17, 0, 0, TAU);
  ctx.fill();
  drawFace(ctx, look, 0.02, shoulderY, 0, 0, false);
  ctx.restore();
}

// ---------- Slide ----------
// Side slide seen from behind: the runner drops onto one hip and leans that
// way, the near hand planted on the road, the other arm thrown up for
// balance, legs sliding out ahead. Drawn leaning left; mirrored for right.
// Each joint blends from a running-height pose (0) to the full slide (1).

const lerp = (a, b, t) => a + (b - a) * t;
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

const SLIDE_POSE = {
  lean: -0.62, // torso tilt at full slide (radians, toward the planted hand)
  hipX: 0.05,
  hipY: [-0.9, -0.22],
  torso: 0.44, // hip to shoulder
  // [x, y] at blend 0, then at blend 1
  underKnee: [[-0.13, -0.48], [0.05, -0.12]], // lower leg folded on the road
  underFoot: [[-0.12, -0.05], [0.3, -0.2]],
  topKnee: [[0.13, -0.48], [0.38, -0.3]], // upper leg stretched out ahead
  topFoot: [[0.12, -0.05], [0.56, -0.42]],
  plantElbow: [[-0.32, -1.0], [-0.62, -0.25]],
  plantHand: [[-0.28, -0.75], [-0.8, -0.03]],
  // free arm, relative to its shoulder, in the tilted torso's frame
  freeElbow: [[0.07, 0.24], [0.22, -0.12]],
  freeHand: [[0.03, 0.49], [0.28, -0.4]],
};

const SLIDE_IN = 0.12; // seconds to drop into the slide
const SLIDE_OUT = 0.16; // seconds to get back up

/** How far into the slide pose the runner is (0..1), easing in and out. */
export function slideBlend(slideTime, duration = C.SLIDE_DURATION) {
  if (slideTime <= 0) return 0;
  const t = Math.min(1, (duration - slideTime) / SLIDE_IN, slideTime / SLIDE_OUT);
  return smooth(Math.max(0, t));
}

/**
 * The runner: lane movement, jump/slide physics and drawing.
 * Logic has no DOM dependency, so it can be unit-tested in Node.
 */
export class Player {
  constructor() {
    this.look = buildLook();
    this.reset();
  }

  /** Sets the character and outfit (from catalog.buildLook). */
  setLook(look) {
    this.look = look;
  }

  reset() {
    this.lane = 0; // -1, 0 or 1
    this.x = 0; // actual sideways position (eases toward the lane)
    this.y = 0; // height above the road
    this.floor = 0; // height of what's underfoot: the road (0) or a vehicle roof
    this.floorEntity = null; // the vehicle being stood on
    this.climb = null; // pulling up onto a roof: {from, to, t}
    this.coyote = 0; // seconds left to still jump after running off an edge
    this.vy = 0; // vertical velocity
    this.slideTime = 0;
    this.slideQueued = false;
    this.slideSide = 1; // -1 leans left, 1 leans right (flips before each slide)
    this.stride = 0; // 0..1 through one full running cycle (two steps)
    this.jumpBoost = 1; // raised by the spring shoes power-up
    this.slipTime = 0; // on ice: steering is delayed until this runs out
    this.queuedLane = 0; // lane change pressed while skidding
    this.jumps = 0; // counted for daily missions
    this.slides = 0;
  }

  get onGround() {
    return this.y <= this.floor + 0.001 && !this.climb;
  }

  get isSliding() {
    return this.slideTime > 0;
  }

  /** Hitbox height: shorter while sliding. */
  get height() {
    return this.isSliding ? C.SLIDE_HEIGHT : C.PLAYER_HEIGHT;
  }

  /** @returns {boolean} true if the lane actually changed */
  moveLane(direction) {
    if (this.slipTime > 0) {
      this.queuedLane = direction; // applied once the skid ends
      return false;
    }
    const next = Math.max(-1, Math.min(1, this.lane + direction));
    if (next === this.lane) return false;
    this.lane = next;
    return true;
  }

  /** @returns {boolean} true if a jump started */
  jump() {
    const offEdge = this.coyote > 0 && this.vy <= 0 && !this.climb; // just ran off a roof
    if (!this.onGround && !offEdge) return false;
    this.coyote = 0;
    this.vy = C.JUMP_VELOCITY * this.jumpBoost;
    this.y = Math.max(this.y, this.floor) + 0.001;
    this.jumps++;
    this.slideTime = 0;
    return true;
  }

  /**
   * In the air: drop fast and slide on landing. On the ground: slide.
   * @returns {boolean} true if a slide started immediately
   */
  duck() {
    if (!this.onGround) {
      this.vy = C.FAST_FALL_VELOCITY;
      this.slideQueued = true;
      return false;
    }
    if (this.isSliding) return false;
    this.startSlide();
    return true;
  }

  /** @returns {boolean} true on the frame the player lands */
  /** Slides alternate sides, so repeated slides don't look identical. */
  startSlide() {
    this.slideTime = C.SLIDE_DURATION;
    this.slideSide = -this.slideSide;
    this.slides++;
  }

  /** Advances the running animation; cadence follows the running speed. */
  advanceStride(dt, speed) {
    this.stride = (this.stride + (dt * stepsPerSecond(speed)) / 2) % 1;
  }

  /** What's underfoot this frame (set by the game from the vehicles around). */
  setFloor(height, entity = null) {
    this.floor = height;
    this.floorEntity = entity;
  }

  /** Climbs onto a roof at this height. @returns {boolean} true if a climb started */
  vault(height) {
    if (this.climb) return false;
    this.climb = { from: this.y, to: height, t: 0 };
    this.vy = 0;
    this.slideTime = 0;
    return true;
  }

  /** Stepping on ice: no steering for a moment. */
  slip() {
    this.slipTime = C.ICE_SLIP;
  }

  get isSlipping() {
    return this.slipTime > 0;
  }

  update(dt, speed = C.START_SPEED) {
    this.advanceStride(dt, speed);
    if (this.slipTime > 0) {
      this.slipTime -= dt;
      if (this.slipTime <= 0 && this.queuedLane) {
        this.slipTime = 0;
        this.moveLane(this.queuedLane);
        this.queuedLane = 0;
      }
    }
    this.x += (this.lane * C.LANE_WIDTH - this.x) * Math.min(1, dt * C.LANE_SWITCH_RATE);

    let landed = false;
    if (this.climb) {
      // Pull-up: ease onto the roof
      const c = this.climb;
      c.t = Math.min(1, c.t + dt / C.CLIMB_TIME);
      this.y = c.from + (c.to - c.from) * (1 - (1 - c.t) ** 2);
      if (c.t >= 1) {
        this.climb = null;
        landed = true;
      }
    } else if (this.y < this.floor) {
      this.vault(this.floor); // stepping up (cab -> cargo box)
    } else if (this.y > this.floor || this.vy > 0) {
      this.vy -= C.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= this.floor) {
        this.y = this.floor;
        this.vy = 0;
        landed = true;
        if (this.slideQueued) {
          this.startSlide();
          this.slideQueued = false;
        }
      }
    }
    if (this.slideTime > 0) this.slideTime -= dt;
    this.coyote = this.onGround ? C.COYOTE_TIME : Math.max(0, this.coyote - dt);
    return landed;
  }

  /**
   * Draws the runner from behind with a jointed skeleton, in local units
   * (1 = one world unit, y negative is up).
   * @param {import('../core/Renderer.js').Renderer} r
   */
  draw(r, clock, running) {
    const { ctx } = r;
    const ground = r.project(this.x, this.floor, C.PLAYER_Z);
    const [px, py, s] = r.project(this.x, this.y, C.PLAYER_Z);

    // Shadow shrinks as the player rises
    ctx.fillStyle = SHADOW;
    ctx.beginPath();
    const lift = Math.min(this.y - this.floor, 1.5);
    ctx.ellipse(ground[0], ground[1], 0.42 * s * (1 - lift * 0.3), 0.1 * s, 0, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(s, s);
    let lean = (this.lane * C.LANE_WIDTH - this.x) * 0.06; // lean into lane changes
    if (this.slipTime > 0) lean += Math.sin(clock * 22) * 0.09; // wobble on ice
    ctx.rotate(lean);
    this.drawBody(ctx, running);
    ctx.restore();
  }

  /**
   * Draws the figure with its feet at the origin, in local units. Also used
   * for the store preview.
   */
  drawBody(ctx, running, { front = false, clock = 0 } = {}) {
    const c = this.look;
    const airborne = this.y > this.floor + 0.02 || this.climb !== null;
    const sliding = this.isSliding;
    const gait = running && !airborne && !sliding;
    const cycle = this.stride;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (sliding) {
      this.drawSlide(ctx, slideBlend(this.slideTime), this.slideSide);
      return;
    }

    // Body is lowest at mid-stance (knee absorbing the landing) and highest
    // in the flight phase between steps: two bobs per cycle.
    const bob = gait ? 0.04 * (1 - Math.cos(TAU * 2 * (cycle - STANCE / 2))) : 0;
    const crouch = airborne ? 0.08 : 0;
    const hipH = HIP_HEIGHT + bob - crouch;
    // Hips sway toward the planted leg; shoulders counter-rotate
    const sway = gait ? Math.sin(TAU * cycle) * 0.025 : 0;
    const tilt = gait ? Math.sin(TAU * cycle) * 0.035 : 0;

    const hipY = -hipH;
    const shoulderY = hipY - 0.45;
    const headY = shoulderY - 0.27;
    // From the front, "further ahead" is toward the camera: lower on screen
    const toScreen = (p) => -p.height - p.depth * DEPTH_TO_SCREEN * (front ? -1 : 1);

    // ----- Legs -----
    const legs = [-1, 1].map((side) => {
      // Airborne: freeze a stride pose (lead knee driving, trail heel up)
      const u = airborne ? (side < 0 ? 0.88 : 0.55) : gait ? (cycle + (side > 0 ? 0.5 : 0)) % 1 : 0.1;
      const f = footAt(u);
      const { knee, foot } = solveKnee(0, hipH, f.depth, f.height + (airborne ? 0.12 : 0));
      const hipX = side * 0.11 + sway;
      return {
        side,
        depth: foot.depth,
        hip: [hipX, hipY],
        knee: [hipX + side * 0.02, toScreen(knee)],
        foot: [hipX + side * 0.01, toScreen(foot)],
        // Heel kicked up behind: the sole faces the camera
        kicked: foot.depth < -0.12 && foot.height > 0.18,
      };
    });
    legs.sort((a, b) => (front ? a.depth - b.depth : b.depth - a.depth)); // far leg first

    const drawShoe = (leg) => {
      const k = 1 - leg.depth * 0.25 * (front ? -1 : 1); // closer feet look bigger
      ellipse(ctx, leg.foot[0], leg.foot[1] + 0.02, 0.1 * k, 0.075 * k, c.shoe);
      if (leg.kicked && !front) ellipse(ctx, leg.foot[0], leg.foot[1] + 0.03, 0.08 * k, 0.055 * k, c.sole);
    };
    for (const leg of legs) {
      limb(ctx, leg.hip, leg.knee, 0.18, c.pants);
      limb(ctx, leg.knee, leg.foot, 0.14, c.pants);
      limb(ctx, [leg.hip[0] + leg.side * 0.04, leg.hip[1]], [leg.knee[0] + leg.side * 0.04, leg.knee[1]], 0.04, c.pantsLight);
      if (c.pantsTrim) {
        limb(ctx, [leg.hip[0] + leg.side * 0.08, leg.hip[1]], [leg.knee[0] + leg.side * 0.07, leg.knee[1]], 0.035, c.pantsTrim);
        limb(ctx, [leg.knee[0] + leg.side * 0.06, leg.knee[1]], [leg.foot[0] + leg.side * 0.05, leg.foot[1] - 0.04], 0.035, c.pantsTrim);
      }
      if (!leg.kicked || front) drawShoe(leg); // from the front, a raised heel is behind the leg
    }

    ctx.save();
    ctx.translate(sway * 0.5, hipY);
    ctx.rotate(tilt);
    ctx.translate(0, -hipY);

    if (front) drawTorsoFront(ctx, c, shoulderY, hipY);
    else drawTorso(ctx, c, shoulderY, hipY);

    // ----- Arms: bent ~90°, swinging from the shoulder opposite to the legs -----
    for (const side of [-1, 1]) {
      const shoulder = [side * 0.25, shoulderY + 0.06];
      // Arm on side -1 moves with leg +1, and vice versa
      const legPhase = (cycle + (side < 0 ? 0.5 : 0)) % 1;
      const swing = airborne ? (side < 0 ? -0.5 : 0.7) : gait ? Math.cos(TAU * (legPhase + 0.05)) : 0;
      const theta = swing * 0.75; // upper arm: + forward, - back
      const sH = -(shoulderY + 0.06);
      const e = { depth: Math.sin(theta) * 0.3, height: sH - Math.cos(theta) * 0.3 };
      const phi = theta + 1.55; // forearm angle
      const h = { depth: e.depth + Math.sin(phi) * 0.27, height: e.height - Math.cos(phi) * 0.27 };
      // Elbows flare out when driven back; hands come toward the centre in front
      const elbow = [side * (0.31 + Math.max(0, -swing) * 0.1), toScreen(e)];
      const hand = [side * (0.27 - Math.max(0, h.depth) * 0.25), toScreen(h)];
      limb(ctx, shoulder, elbow, 0.13, c.hoodie);
      limb(ctx, elbow, hand, 0.11, side < 0 ? c.hoodieShade : c.hoodie);
      trimLine(ctx, c, [shoulder[0] + side * 0.05, shoulder[1]], [elbow[0] + side * 0.05, elbow[1]]);
      ellipse(ctx, hand[0], hand[1] + 0.03, 0.055, 0.06, c.skin);
    }

    // Head stays steady: runners keep their eyes level
    const hairSwing = gait ? Math.sin(TAU * cycle) : airborne ? -0.6 : 0;
    if (front) drawFace(ctx, c, headY, shoulderY, -tilt * 0.8, hairSwing, clock % 3.4 < 0.13);
    else drawHead(ctx, c, headY, shoulderY, -tilt * 0.8, hairSwing);

    ctx.restore();

    // A heel kicked up behind is closer to the camera than the body
    if (!front) for (const leg of legs) if (leg.kicked) drawShoe(leg);
  }

  /**
   * @param {number} k blend from running height (0) to the full slide (1)
   * @param {number} side -1 leans left, 1 leans right
   */
  drawSlide(ctx, k, side) {
    const c = this.look;
    const P = SLIDE_POSE;
    ctx.scale(-side, 1); // the pose below leans left
    const hipX = P.hipX * k;
    const hipY = lerp(...P.hipY, k);
    const shoulderY = hipY - P.torso;
    const headY = shoulderY - 0.27;
    const lean = P.lean * k;

    // Legs slide out ahead, the lower one folded flat on the road
    const legs = [
      { hip: [hipX - 0.11, hipY], knee: lerp2(...P.underKnee, k), foot: lerp2(...P.underFoot, k) },
      { hip: [hipX + 0.11, hipY], knee: lerp2(...P.topKnee, k), foot: lerp2(...P.topFoot, k) },
    ];
    for (const leg of legs) {
      limb(ctx, leg.hip, leg.knee, 0.18, c.pants);
      limb(ctx, leg.knee, leg.foot, 0.14, c.pants);
      limb(ctx, [leg.hip[0] + 0.03, leg.hip[1]], [leg.knee[0] + 0.03, leg.knee[1]], 0.04, c.pantsLight);
      ellipse(ctx, leg.foot[0], leg.foot[1] + 0.02, 0.1, 0.075, c.shoe);
    }
    const out = legs[1].foot; // its heel faces us: show the sole
    ellipse(ctx, out[0], out[1] + 0.05, 0.075 * k, 0.04 * k, c.sole);

    // Torso tilts over the planted hand, pivoting at the hip
    const tilted = (draw) => {
      ctx.save();
      ctx.translate(hipX, hipY);
      ctx.rotate(lean);
      ctx.translate(0, -hipY);
      draw();
      ctx.restore();
    };
    tilted(() => drawTorso(ctx, c, shoulderY, hipY));

    // Planted arm: from the tilted shoulder down to the palm flat on the road
    const sx = -0.25;
    const sy = shoulderY + 0.06 - hipY;
    const shoulder = [hipX + sx * Math.cos(lean) - sy * Math.sin(lean), hipY + sx * Math.sin(lean) + sy * Math.cos(lean)];
    const elbow = lerp2(...P.plantElbow, k);
    const hand = lerp2(...P.plantHand, k);
    limb(ctx, shoulder, elbow, 0.13, c.hoodieShade);
    limb(ctx, elbow, hand, 0.11, c.hoodieShade);
    ellipse(ctx, hand[0] - 0.02 * k, hand[1] + 0.02, 0.055 + 0.035 * k, 0.06 - 0.025 * k, c.skin);

    tilted(() => {
      // Free arm thrown up and out for balance
      const fs = [0.25, shoulderY + 0.06];
      const [ex, ey] = lerp2(...P.freeElbow, k);
      const [hx, hy] = lerp2(...P.freeHand, k);
      const fe = [fs[0] + ex, fs[1] + ey];
      const fh = [fs[0] + hx, fs[1] + hy];
      limb(ctx, fs, fe, 0.13, c.hoodie);
      limb(ctx, fe, fh, 0.11, c.hoodie);
      ellipse(ctx, fh[0], fh[1] + 0.03, 0.055, 0.06, c.skin);
      // Head stays closer to upright than the body, eyes on the road
      drawHead(ctx, c, headY, shoulderY, -lean * 0.55, 0.8 * k);
    });
  }
}
