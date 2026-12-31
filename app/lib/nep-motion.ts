import {
  type Context, type Point, ellipse, fill, gesture, linear, mix, pulse, radial, shade, step,
} from './nep-drawing';
import { drawCelebration, drawSleep } from './nep-reactions';
import { drawDawn, drawWakePaws, type Wake } from './nep-wake';
import { blush, drawAccents, motionLines } from './nep-accents';
import { NEP_FRAMES, REST, type NepPose, type TouchMotion } from './nep-touch';

const { sin, cos, PI, max } = Math;
const TAU = PI * 2;
const RAD = PI / 180;
const PERIOD = 8;

function blink(t: number, center: number, duration = 1) {
  return gesture((t - center) / duration, -0.104, -0.018, 0.031, 0.161);
}

function tilt(t: number, headphones: boolean) {
  return headphones
    ? 0.88 * gesture(t, 0.45, 1.48, 2.03, 2.94) - 0.45 * gesture(t, 3.16, 4.06, 4.42, 5.19)
      + 0.71 * gesture(t, 5.34, 6.02, 6.48, 7.46)
    : gesture(t, 0.18, 1.17, 1.88, 2.94) - 0.38 * gesture(t, 3.08, 4.03, 4.42, 5.15)
      + 0.52 * gesture(t, 5.52, 6.27, 6.65, 7.56);
}

function motionAt(time: number, headphones: boolean, touch: TouchMotion) {
  const t = time % PERIOD;
  const phase = TAU * t / PERIOD;
  const look = tilt(t, headphones);
  // Sample the same gesture a little later at the leaf tips and the headband.
  const delayed = tilt((t + PERIOD - 0.142) % PERIOD, headphones);
  const trail = tilt((t + PERIOD - 0.27) % PERIOD, headphones);
  const inertia = (delayed - look) * 1.68 - (trail - delayed) * 0.49;
  const eyesClosed = headphones
    ? max(blink(t, 1.37, 1.28), blink(t, 4.19, 1.04), blink(t, 5.88, 1.47))
    : max(blink(t, 0.69), blink(t, 3.48, 1.12), blink(t, 3.81, 0.9), blink(t, 6.37, 1.14));
  const breath = sin(phase * 2 + (headphones ? -0.64 : 0.15));
  const nod = headphones
    ? 0.94 * pulse(t, 1.38, 0.3) + 0.6 * pulse(t, 1.95, 0.26)
      + 0.93 * pulse(t, 5.89, 0.33) - 0.24 * pulse(t, 6.38, 0.21)
    : -0.5 * pulse(t, 1.24, 0.37) + 0.65 * pulse(t, 3.58, 0.32) + 0.25 * pulse(t, 6.22, 0.4);
  const squash = nod * 1.02 + 0.29 * breath;
  const roll = RAD * ((headphones ? 6.4 : -7.7) * look
    + (headphones ? 1.6 : 1.05) * sin(phase * 2 + 0.12) - (headphones ? 0.69 : 1.18) * cos(phase * 3));
  const leafPhase = phase * 3 + (headphones ? 1.54 : -0.22);

  const idle = 1 - 0.88 * touch.active;
  return {
    touch,
    roll: roll * idle + touch.roll,
    squash: squash * idle + touch.press,
    eyesClosed: eyesClosed * (1 - touch.active),
    dx: ((headphones ? 13 : -24) * look + (headphones ? -3 : 3) * breath) * idle + touch.dx * (headphones ? 0.4 : 1),
    dy: ((headphones ? 21 : 11) * squash + (headphones ? 1.8 : -5.1) * sin(phase * 2)) * idle + touch.dy,
    pitch: (headphones ? 0.105 * squash - 0.044 * look : 0.036 * look) * idle - 0.13 * touch.wide,
    yaw: ((headphones ? -0.069 : -0.097) * look + 0.035 * sin(phase * 3)) * idle + touch.gaze,
    bandRoll: (roll * 0.83 + RAD * 1.48 * inertia) * idle + touch.roll * 0.83,
    sway: RAD * (sin(leafPhase) * 4.3 + sin(phase * 2 + 0.65) * 1.8 + (headphones ? 12 : -13) * inertia) * idle + touch.bend,
    flex: RAD * (3.7 * sin(leafPhase - 0.73) + 4.5 * inertia + 3.2 * squash) * idle + touch.flex,
    flap: RAD * (3.8 * sin(leafPhase - 1.95) + 5.1 * squash - 3.7 * inertia) * idle + touch.flap,
  };
}

type Motion = ReturnType<typeof motionAt>;

function drawEye(ctx: Context, x: number, y: number, w: number, h: number, angle: number, side: number, motion: Motion) {
  const { touch, yaw: turn } = motion;
  const closed = max(motion.eyesClosed, side < 0 ? touch.left : touch.right);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  blush(ctx, side * 31, 64 + (1 - closed) * (23 + 9 * touch.wide), 0, touch.pink);
  w *= (1 - 0.055 * closed) * (1 + 0.13 * touch.wide);
  h *= 1 + 0.125 * touch.wide;
  const m = closed * 8;
  const arch = closed ** 2 * h * (0.28 - 0.82 * touch.joy);
  const height = h * (1 - closed) + (6.8 + 2 * touch.joy) * closed;
  const path = new Path2D();
  const steps = 36;
  for (let j = 0; j <= steps; j++) {
    const a = j / steps * TAU;
    const dx = cos(a), dy = sin(a);
    const xx = dx * w;
    const yy = dy * height + arch * (0.62 - dx * dx) + m;
    if (j === 0) path.moveTo(xx, yy);
    else path.lineTo(xx, yy);
  }
  path.closePath();
  fill(ctx, path, linear(ctx, -w * 0.26, -h, w * 0.29, h, '#352e38', '#241f2b', '#332932'));
  ctx.clip(path);
  shade(ctx, -0.38 * w, -h * 0.57, w * 1.25, h * 0.94, '255,239,211', 0.075);
  const shine = max(0, 1 - closed * 1.38);
  if (shine > 0) {
    const rx = -(0.41 + angle * 0.5) * w + turn * 41, ry = -0.56 * h * (1 - closed) + m;
    ctx.globalAlpha = shine;
    ellipse(ctx, rx, ry, w * (0.25 + 0.055 * touch.wide), w * (0.27 + 0.05 * touch.wide), '#fff5e4', angle * 0.62);
    if (touch.wide > 0.05) ellipse(ctx, w * 0.26, h * 0.44, w * 0.13 * touch.wide, w * 0.14 * touch.wide, '#eee0ff');
  }
  ctx.restore();
}

function drawEyes(ctx: Context, motion: Motion, headphones: boolean) {
  const cx = headphones ? 283 : 321, cy = headphones ? 423 : 380;
  const tilt = (headphones ? -0.178 : -0.664) + motion.roll;
  const sep = headphones ? 82 : 81;
  // Project two eyes on a convex face, keeping a softly curved seam during the blink.
  const radius = headphones ? 233 : 212;
  for (const side of [-1, 1]) {
    const az = side * Math.asin(sep / radius) + motion.yaw;
    const elev = motion.pitch;
    const u = radius * sin(az) * cos(elev);
    const v = radius * sin(elev);
    const x = cx + motion.dx + u * cos(tilt) - v * sin(tilt);
    const y = cy + motion.dy + u * sin(tilt) + v * cos(tilt);
    const w = (headphones ? 40 : 43.6) * cos(az) / 0.932;
    const h = (headphones ? 61 : 65) * (1 - 0.046 * motion.squash);
    drawEye(ctx, x, y, w, h, tilt + (headphones ? 0.025 : 0.026) * side, side, motion);
  }
}

function drawSprout(ctx: Context, motion: Motion, headphones: boolean, baseX: number, baseY: number, droop = 0) {
  ctx.save();
  ctx.translate(baseX, baseY);
  const stemAngle = motion.roll * (0.78 - 0.48 * droop) + motion.sway;
  ctx.rotate(stemAngle);
  // Two lobes share a root. Outlying points bend more than the stem.
  const local = (x: number, y: number, flex: number): Point => {
    const a = flex * Math.min(1, Math.hypot(x, y) / 255);
    return [x * cos(a) - y * sin(a), y * cos(a) + x * sin(a)];
  };
  const path = new Path2D();
  // Bend the existing leaves all the way from sleep to their normal contours.
  const left = (x: number, y: number, u: number, v: number): Point =>
    local(mix(x, u, droop), mix(y, v, droop), motion.flap);
  const right = (x: number, y: number, u: number, v: number): Point =>
    local(mix(x, u, droop), mix(y, v, droop), motion.flex);
  const bez = (a: Point, b: Point, d: Point) => path.bezierCurveTo(...a, ...b, ...d);
  if (headphones) {
    path.moveTo(0, 0);
    bez(left(-40, -2, -36, 0), left(-45, -29, -56, -42), left(-102, -37, -133, -35));
    bez(left(-174, -49, -207, -31), left(-158, -117, -164, -116), left(-105, -126, -104, -111));
    bez(left(-73, -132, -67, -109), left(-44, -119, -47, -89), [-26, -97 + 32 * droop]);
    bez(right(-11, -160, 4, -105), right(74, -224, 87, -113), right(147, -222, 153, -64));
    bez(right(233, -220, 222, -12), right(232, -129, 189, 60), right(157, -89, 130, 29));
    bez(right(94, -54, 62, -7), right(55, -54, 52, -22), [19, -11]);
    bez([14, -4], [9, 0], [0, 0]);
  } else {
    path.moveTo(0, 0);
    bez(left(-39, -7, -36, 0), left(-81, 35, -68, -38), left(-126, 10, -132, -34));
    bez(left(-207, -36, -222, -28), left(-106, -130, -116, -179), left(-15, -84, -24, -65));
    bez(right(-7, -151, 4, -105), right(69, -243, 87, -113), right(138, -242, 153, -64));
    bez(right(222, -240, 222, -12), right(226, -149, 189, 60), right(140, -99, 130, 29));
    bez(right(74, -61, 62, -7), right(72, -74, 52, -22), [23, -12]);
    bez([15, -3], [10, 1], [0, 0]);
  }
  path.closePath();
  fill(ctx, path, linear(ctx, 10, -230 + 133 * droop, 50, 7 + 21 * droop, '#f2ffa8', [0.44, '#e1fb5a'], [0.76, '#cbf426'], '#abda12'));
  ctx.clip(path);
  shade(ctx, headphones ? -86 : -95, headphones ? -127 : -91, 139, 102, '251,255,180', 0.92);
  shade(ctx, headphones ? -104 : -83, headphones ? -96 : -45, 108, 76, '228,255,72', 0.88);
  shade(ctx, 93, -182 + 121 * droop, 140, 70, '250,255,157', 0.6, -0.74 + 1.11 * droop);
  shade(ctx, 145, -84 + 107 * droop, 160, 46, '158,205,9', 0.32, -0.53 + 0.77 * droop);
  shade(ctx, -21, -30, 110, 36, '220,254,64', 0.9, 0.34);
  shade(ctx, 0, 0, 38, 12, '118,169,0', 0.26);
  ctx.restore();
}

function drawPaw(ctx: Context, x: number, y: number, r: number) {
  shade(ctx, x - 12, y + 16, r * 1.51, r * 1.4, '47,12,85', 0.48);
  ellipse(ctx, x, y, r, r * 1.034, radial(ctx, x - r * 0.45, y - r * 0.89, r * 1.95, '#fcf4ff', '#dec0fb', [0.76, '#c5a2ee'], '#a77fda'));
  shade(ctx, x - r * 0.41, y - r * 0.57, r * 0.58, r * 0.28, '255,255,255', 0.26, -0.66);
}

function drawPeeking(ctx: Context, motion: Motion, wake?: Wake) {
  const { dx, dy, touch: m } = motion;
  // Duck behind the edge. Only the paws may cross it.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-160, -56, 671, 700);
  ctx.clip();
  ctx.translate(511 + 342 * m.hide + 176 * m.peek, 430);
  ctx.scale(1 + m.stretch, 1 - m.squeeze);
  ctx.translate(-511, -430);
  const cheek = new Path2D();
  cheek.moveTo(511, 309);
  cheek.bezierCurveTo(489, 203 + dy, 384 + dx, 177 + dy, 291 + dx, 217 + dy);
  cheek.bezierCurveTo(164 + dx, 264 + dy, 92 + dx, 372 + dy, 112 + dx, 476 + dy * 0.67);
  cheek.bezierCurveTo(131 + dx, 589 + dy * 0.33, 261 + dx * 0.62, 645 + dy * 0.25, 368 + dx * 0.24, 627);
  cheek.bezierCurveTo(448, 616, 490, 584, 511, 554);
  cheek.closePath();
  const atX = 229 + dx + sin(motion.roll) * 106, atY = 271 + dy - sin(motion.roll) * 79;
  ctx.save();
  ctx.clip(cheek);
  ctx.fillStyle = radial(ctx, 268 + dx, 334 + dy, 318, '#fdf1f7', [0.36, '#ecd9ff'], [0.72, '#d3b8fa'], [0.93, '#ba98ed'], '#ae88e4');
  ctx.fillRect(-80, 100, 630, 590);
  shade(ctx, 221 + dx, 278 + dy, 237, 55, '255,255,230', 0.91, -0.59);
  shade(ctx, 319 + dx, 376 + dy, 177, 160, '255,255,255', 0.44);
  shade(ctx, 466, 422, 97, 222, '145,94,209', 0.26);
  shade(ctx, 508, 435, 27, 175, '54,13,105', 0.32);
  shade(ctx, 299 + dx, 616, 154, 69, '145,82,230', 0.22, 0.08);
  shade(ctx, atX, atY + 5, 92, 42, '153,173,36', 0.45, -0.42);
  shade(ctx, atX + 1, atY, 43, 15, '119,149,11', 0.45, -0.42);
  shade(ctx, 485, 325, 86, 89, '94,39,150', 0.36 * (1 - (m.side > 0 ? m.lift : 0)));
  shade(ctx, 481, 556, 87, 87, '95,43,145', 0.39 * (1 - (m.side < 0 ? m.lift : 0)));
  drawEyes(ctx, motion, false);
  ctx.restore();
  drawSprout(ctx, motion, false, atX, atY, wake?.droop);
  ctx.restore();
  for (const side of [-1, 1]) {
    const top = side > 0;
    const moving = side * m.side > 0;
    const lift = moving ? m.lift : 0, wave = moving ? m.wave : 0;
    const rub = top && wake ? wake.rub : 0;
    const wiggle = top && wake ? wake.wiggle : 0;
    const x = top ? 492 - 48 * lift + 32 * wave - 100 * rub + 9 * wiggle : 487 - 64 * lift + 31 * wave;
    const y = top ? 307 - 82 * lift + 10 * wave + 8 * m.grip + 45 * rub + 11 * wiggle : 560 - 18 * lift - 14 * wave - 8 * m.grip;
    drawPaw(ctx, x, y, (top ? 44.3 : 44.6) + 11 * lift + m.grip);
    if (moving) motionLines(ctx, x, y, top ? -0.93 : 3.27, m.arc);
  }
}

function drawBand(ctx: Context) {
  const band = new Path2D('M58 429 C93 314 213 226 342 234 C463 241 516 313 532 413');
  ctx.lineCap = 'round';
  function bandStroke(color: CanvasGradient, width: number) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(band);
  }
  bandStroke(linear(ctx, 0, 232, 0, 388, '#c6aafa', '#8e69d1', '#4a326f'), 47);
  ctx.translate(0, 7);
  bandStroke(linear(ctx, 0, 217, 0, 365, '#827b92', [0.21, '#4b4455'], [0.64, '#292334'], '#352e37'), 42);
  ctx.translate(0, -7);
}

function drawEarCup(ctx: Context, right: boolean) {
  ctx.save();
  ctx.translate(right ? 526 : 70, right ? 448 : 457);
  ctx.rotate(right ? 0.012 : 0.245);
  if (right) {
    ellipse(ctx, -4, 1, 75, 109, linear(ctx, -72, -1, 65, 0, '#2d203c', '#655970', '#2a2337'));
    ellipse(ctx, 3, -1, 71, 107, radial(ctx, -48, -89, 188, '#887e98', '#524a62', '#2c2538'));
    ellipse(ctx, 19, 1, 54, 105, linear(ctx, 25, -104, 22, 111, '#dbb5ff', [0.17, '#a87ee8'], '#815bbe', [0.82, '#553a7a'], '#ad86e3'));
    ellipse(ctx, 26, 0, 49, 101, radial(ctx, -3, -61, 161, '#746987', '#473d58', '#271f39'));
    shade(ctx, 43, -52, 26, 57, '196,171,230', 0.23, -0.29);
  } else {
    ellipse(ctx, 0, 3, 70, 100, linear(ctx, -76, 0, 42, 0, '#9f7dda', '#61498f', '#33273f'));
    ellipse(ctx, 10, 1, 75, 102, radial(ctx, -23, -73, 188, '#847493', '#443754', '#221d2c'));
    ellipse(ctx, 5, 6, 61, 98, linear(ctx, -55, -25, 2, 0, '#b297ee', '#6a4d8c', '#45385c'));
    ellipse(ctx, 19, 4, 64, 99, radial(ctx, -35, -73, 170, '#8d7f9b', '#54495e', '#292336'));
  }
  ctx.restore();
}

function drawListening(ctx: Context, motion: Motion, wake?: Wake) {
  const sx = motion.dx, sy = motion.dy, turn = motion.bandRoll;
  const m = motion.touch;
  ctx.save();
  ctx.translate(295, 612);
  ctx.scale(1 + 0.27 * m.stretch, 1 - 0.72 * m.squeeze - 0.09 * m.hide);
  ctx.translate(-295, -612);
  // Tilt the band and the upper face around the same pivot. The lower
  // contour stays planted on the field while the rest of the body leans.
  const cosTurn = cos(turn);
  const sinTurn = sin(turn);
  const project = (x: number, y: number): Point => [
    295 + sx + (x - 295) * cosTurn - (y - 428) * sinTurn,
    428 + sy + (x - 295) * sinTurn + (y - 428) * cosTurn,
  ];
  function headset() {
    ctx.translate(295 + sx, 428 + sy);
    ctx.rotate(turn);
    ctx.translate(-295, -428);
  }

  shade(ctx, 282, 591, 332, 46, '9,6,18', 0.61);
  shade(ctx, 285, 597, 250, 19, '7,3,15', 0.59);
  ctx.save();
  headset();
  drawBand(ctx);
  drawEarCup(ctx, false);
  ctx.restore();
  const head = new Path2D();
  const bulge = 4 * motion.squash, center = 273 + sx * 0.74;
  head.moveTo(40 - bulge, 545);
  head.bezierCurveTo(39 - bulge, 518, ...project(61, 512), ...project(62, 474));
  head.bezierCurveTo(...project(64, 344), ...project(162, 253), ...project(284, 244));
  head.bezierCurveTo(...project(402, 233), ...project(501, 289), ...project(525, 439));
  head.bezierCurveTo(...project(542, 503), 545 + bulge, 541, 530 + bulge, 571);
  head.bezierCurveTo(507 + bulge, 620, 444, 573, 386, 586);
  head.bezierCurveTo(354, 592, center + 41, 615 + bulge, center, 615 + bulge);
  head.bezierCurveTo(center - 47, 616 + bulge, 188, 586, 148, 584);
  head.bezierCurveTo(113, 580, 42 - bulge, 607, 40 - bulge, 545);
  head.closePath();
  const [lx, ly] = project(262, 277);
  ctx.save();
  ctx.clip(head);
  ctx.fillStyle = radial(ctx, ...project(246, 326), 330, '#fef4f2', [0.32, '#f8e6ff'], [0.65, '#dec6ff'], [0.83, '#c8a7f7'], '#a679d9');
  ctx.fillRect(-50, 130, 700, 550);
  shade(ctx, ...project(193, 289), 200, 48, '255,253,238', 0.92, turn - 0.36);
  shade(ctx, ...project(299, 392), 129, 128, '255,255,255', 0.33);
  shade(ctx, 250, 540, 174, 65, '218,193,255', 0.46);
  shade(ctx, 130, 578, 109, 21, '130,79,207', 0.22, 0.08);
  shade(ctx, 277, 614, 80, 18, '114,66,202', 0.26);
  shade(ctx, ...project(73, 456), 65, 140, '87,53,131', 0.33, 0.26);
  shade(ctx, ...project(464, 459), 113, 132, '68,35,90', 0.56, 0.05);
  shade(ctx, ...project(490, 478), 79, 106, '46,23,77', 0.58, 0.01);
  shade(ctx, lx, ly + 3, 76, 35, '139,154,24', 0.34, -0.24);
  shade(ctx, lx, ly, 39, 14, '143,167,20', 0.49, -0.25);
  ctx.restore();
  drawEyes(ctx, motion, true);
  ctx.save();
  headset();
  drawEarCup(ctx, true);
  ctx.restore();
  drawSprout(ctx, motion, true, lx, ly, wake?.droop);
  if (wake) {
    ctx.translate(283 + sx, 454 + sy);
    drawWakePaws(ctx, wake);
  } else drawFreePaws(ctx, motion, 283 + sx, 423 + sy, motion.roll - 0.178);
  ctx.restore();
}

// Off the card edge, a double tap hides the eyes behind two tiny hands.
function drawFreePaws(ctx: Context, motion: Motion, cx: number, cy: number, roll: number) {
  const m = motion.touch;
  for (const side of [-1, 1]) {
    const wave = m.side * side > 0 ? m.lift : 0;
    const cover = m.hide + (side === 1 ? m.peek : 0);
    const size = max(wave, cover);
    if (size < 0.01) continue;
    const x = cx + side * (189 - 107 * cover + 25 * m.wave);
    const y = cy + 103 * (1 - size) - 36 * wave + side * 81 * sin(roll) * cover;
    drawPaw(ctx, x, y, 62 * size);
    if (wave) motionLines(ctx, x, y, -1.07, m.arc);
  }
}

// The tip trails the body as the floating jelly changes direction.
function drawFloating(ctx: Context, seconds: number, touch: TouchMotion, wake?: Wake) {
  const t = seconds % PERIOD;
  const phase = t * TAU / PERIOD;
  const motion = motionAt(t, false, touch);
  const bob = sin(phase * 2);
  const trail = sin(phase * 2 - 0.8);
  const roll = -0.23 + motion.roll * 0.55;
  const stretch = 1 + 0.043 * bob - 0.68 * touch.squeeze + 0.09 * touch.pop;
  let dx = 11 * sin(phase) + 0.4 * touch.dx, dy = -25 * bob + touch.dy - 18 * touch.pop;
  let width = 1 / Math.max(0.9, stretch), height = stretch;
  let tipX = -246 + 19 * sin(phase * 2 - 0.4), tipY = 213 + 17 * trail;
  let rootX = -54 + 78 * motion.roll;
  let faceY = -39 + 4 * trail - 18 * touch.wide;
  if (wake) {
    const { t, sleep, breath, tuck, effort, drop, turn, wiggle, press } = wake;
    const rest = step(t, 3.76, 4.59), unfurl = step(t, 2.62, 4.33);
    const blend = (idle: number, waking: number) => mix(idle, waking, touch.active);
    dx = blend(dx, -4 + touch.dx + 7 * sin(t * 1.3));
    dy = blend(dy, 35 * sleep - 5 * breath + 35 * tuck - 55 * effort + 33 * drop - rest * (11 + 17 * sin(t * 1.65)));
    width = blend(width, 1 + touch.stretch);
    height = blend(height, 1 - press);
    tipX = blend(tipX, -141 - 102 * unfurl + 12 * sin(t * 1.72 - 0.66));
    tipY = blend(tipY, 191 + unfurl * 24 + 12 * sin(t * 1.72 - 0.93) + 9 * effort);
    rootX = blend(rootX, -46 + 73 * turn);
    faceY = blend(faceY, -37 + 14 * sleep + 6 * wiggle - 12 * effort);
  }
  ctx.save();
  ctx.translate(322 + dx, 445 + dy);
  ctx.scale(width, height);
  const body = new Path2D();
  body.moveTo(-8, -210);
  body.bezierCurveTo(121, -219, 233, -135, 234, -1);
  body.bezierCurveTo(235, 142, 112, 221, -31, 211);
  body.bezierCurveTo(-104, 207, -133, 184 + 12 * trail, tipX + 41, tipY + 7);
  body.bezierCurveTo(tipX - 1, tipY + 24, tipX - 12, tipY - 3, tipX + 2, tipY - 28);
  body.bezierCurveTo(-197, 111, -249, 64, -230, -23);
  body.bezierCurveTo(-214, -122, -130, -202, -8, -210);
  body.closePath();
  ctx.save();
  ctx.clip(body);
  fill(ctx, body, radial(ctx, -76, -116, 350, '#fff5ed', '#eddbff', [0.78, '#d6b9ff'], '#ac86eb'));
  shade(ctx, -96, -167, 135, 46, '255,255,229', 0.86, -0.39);
  shade(ctx, 107, -79, 89, 116, '255,255,255', 0.23);
  shade(ctx, -61, 196, 218, 35, '133,86,195', 0.29);
  shade(ctx, rootX, -178, 86, 31, '153,178,32', 0.57, -0.26);
  ctx.restore();
  for (const side of [-1, 1]) {
    const x = side * 77;
    drawEye(ctx, x + 6 + 61 * motion.yaw, faceY + x * sin(roll), 39, 55, roll, side, motion);
  }
  drawSprout(ctx, { ...motion, sway: motion.sway + 0.07 * trail }, true, rootX, -181, wake?.droop);
  if (wake) drawWakePaws(ctx, wake);
  else drawFreePaws(ctx, motion, 6 + 61 * motion.yaw, faceY, roll);
  ctx.restore();
}

export const NEP_REACTION_SECONDS = 6;

export function drawNep(ctx: Context, pose: NepPose, seconds: number, touch = REST, wake?: Wake) {
  const frame = NEP_FRAMES[pose];
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.scale(ctx.canvas.width / frame.width, ctx.canvas.height / frame.height);
  ctx.translate(frame.offsetX, frame.offsetY);
  if (wake) drawDawn(ctx, wake.t, pose);
  const current = wake?.motion ?? touch;
  switch (pose) {
    case 'headphones': drawListening(ctx, motionAt(seconds, true, current), wake); break;
    case 'edge': drawPeeking(ctx, motionAt(seconds, false, current), wake); break;
    case 'float': drawFloating(ctx, seconds, current, wake); break;
    case 'sleep': drawSleep(ctx, seconds, touch); break;
    case 'celebrate': drawCelebration(ctx, Math.min(seconds, NEP_REACTION_SECONDS), touch); break;
  }
  if (touch !== REST) drawAccents(ctx, pose, touch);
  ctx.restore();
}
