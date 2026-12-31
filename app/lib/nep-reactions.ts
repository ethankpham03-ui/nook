import { type Context, type Point, ellipse, fill, gesture, linear, mix, pulse, radial, shade, step } from './nep-drawing';
import { blush, motionLines } from './nep-accents';
import type { TouchMotion } from './nep-touch';

const { sin, cos, PI, max, min, exp } = Math;
const TAU = PI * 2;
const clamp = (value: number) => min(1, max(0, value));
type Reaction = ReturnType<typeof sleepPose> | ReturnType<typeof cheerPose>;

// Close the eyes and relax the sprout once. Only the breathing continues.
function sleepPose(t: number) {
  const settling = step(t, 1.12, 2.48);
  const nod = pulse(t, 0.73, 0.34) - 0.38 * pulse(t, 1.18, 0.24) + 0.48 * pulse(t, 2.22, 0.26);
  const breathingPhase = TAU * (t - 2.31) / 3.18;
  const inhale = settling * (0.5 - 0.5 * cos(breathingPhase));
  const doze = gesture(t, 0.21, 0.75, 0.90, 1.38);
  const shut = step(t, 1.18, 1.99);
  const awake = 1 - step(t, 2.6, 4);
  const slump = step(t, 1.32, 2.55);
  return {
    h: 321 - 81 * settling - 28 * nod + 19 * inhale,
    width: 242 + 22 * settling + 8 * nod - 7 * inhale,
    x: -12 + 21 * settling + 10 * nod + 1.7 * sin(breathingPhase),
    roll: -0.115 + 0.06 * nod - 0.116 * settling + 0.015 * sin(breathingPhase),
    yaw: -0.135 + 0.13 * settling + 0.016 * sin(breathingPhase), pitch: 3 + 8 * nod + 4 * settling,
    closed: clamp(doze + shut),
    droop: 0.1 + 0.21 * pulse(t, 0.93, 0.36) + 0.89 * slump + 0.053 * pulse(t, 2.46, 0.28) - 0.037 * inhale,
    sway: -0.02 + 0.065 * sin(t * 3) * (0.93 - 0.7 * settling) * awake + 0.075 * nod,
    flex: 0.062 * sin(3.2 * t - 0.52) * awake + 0.14 * pulse(t, 2.46, 0.21),
    paw(side: number) {
      return {
        x: side * (126 + 8 * settling - 3 * inhale) - 2,
        y: 1 + 2 * slump,
        pressure: 0.24 + settling * 0.64 + nod * 0.18 - inhale * 0.12,
      };
    },
  };
}

function cheerPose(t: number) {
  const lift = step(t, 0.04, 0.64), peek = 1 - lift;
  const gather = pulse(t, 0.97, 0.151);
  const spring = pulse(t, 1.345, 0.188);
  const landing = pulse(t, 1.634, 0.142), bounce = pulse(t, 1.883, 0.179);
  const body = (spring - 0.49 * landing + 0.34 * bounce - 0.12 * pulse(t, 2.115, 0.15));
  const second = pulse(t, 3.34, 0.31) - 0.39 * pulse(t, 3.76, 0.34);
  const lean = sin(t * 2.1 - 0.42);
  const closed = max(gesture(t, 0.90, 1.18, 3.7, 4.15), gesture(t, 5.12, 5.23, 5.28, 5.43));
  return {
    h: 279 - 89 * peek + 12 * pulse(t, 0.58, 0.17) - 40 * gather + 53 * body - 16 * second + 5 * sin(t * 3),
    width: 253 - 17 * peek + 11 * gather - 18 * body + 3 * second,
    x: -16 * peek + 7 * lean - 9 * gather + 11 * body,
    roll: -0.048 - 0.108 * peek - 0.066 * gather + 0.08 * body + 0.062 * lean - 0.07 * second,
    yaw: -0.08 * peek + 0.024 * lean, pitch: 8 * peek + 9 * gather - 9 * body + 6 * second,
    closed,
    droop: 0.04 + 0.23 * peek + 0.20 * gather + 0.14 * pulse(t, 1.7, 0.16) + 0.03 * second,
    sway: 0.085 * sin(3.25 * t - 0.8) + 0.16 * pulse(t, 0.39, 0.2) - 0.13 * gather + 0.19 * pulse(t, 1.2, 0.149) - 0.108 * pulse(t, 1.63, 0.14) + 0.085 * pulse(t, 1.83, 0.15),
    flex: 0.093 * sin(3.9 * t - 0.83) + 0.14 * pulse(t, 1.12, 0.12) - 0.10 * spring,
    paw(side: number) {
      const u = t - side * 0.028;
      const up = clamp(1 - ((u - 1.381) / 0.294) ** 2);
      const rebound = pulse(u, 1.806, 0.076);
      return { x: side * (176 + 77 * up - 12 * gather + 6 * bounce) - 8 * peek,
        y: -up * (87 + side * 11) - rebound * 10 + 3 * pulse(u, 1.68, 0.061),
        pressure: gather * 0.5 + 0.88 * pulse(u, 1.69, 0.071) + 0.34 - 0.54 * up };
    }
  };
}

function drawEyelid(ctx: Context, x: number, y: number, tilt: number, amount: number, joy: boolean, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const arch = (joy ? -1 : 1) * amount ** 2;
  const wide = 39 + amount * 12, deep = 49 * (1 - amount) + 9;
  const p = new Path2D();
  for (let i = 0; i <= 72; i++) {
    const a = i * TAU / 72, dx = cos(a), dy = sin(a);
    const yy = deep * dy + (joy ? 29 : 25) * arch * (0.48 - dx * dx) + amount * 3.5;
    if (i === 0) p.moveTo(dx * wide, yy);
    else p.lineTo(dx * wide, yy);
  }
  p.closePath();
  fill(ctx, p, linear(ctx, -11, -52, 12, 62, '#392f3a', '#241f2c', '#392937'));
  ctx.strokeStyle = '#2d2533';
  ctx.lineWidth = 0.15 + 6 * amount ** 4;
  ctx.stroke(p);
  ctx.clip(p);
  shade(ctx, -15, -33, 52, 60, '255,238,221', 0.10);
  if (amount < 0.74) {
    ctx.globalAlpha *= clamp(1 - amount * 1.37);
    ellipse(ctx, -15 + turn * 20, -29 * (1 - amount) + 4 * amount, 9.1, 10.4, '#fff5e6');
  }
  ctx.restore();
}

function drawSprout(ctx: Context, x: number, y: number, pose: Omit<Reaction, 'paw'>) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pose.roll * 0.53 + pose.sway);
  const d = pose.droop;
  // The tip travels on an arc as the two leaves relax, at different rates.
  const right = clamp(d), left = clamp(d * d * 0.67 + d * 0.33);
  const p = new Path2D();
  const bend = (s: number, k: number, xx: number, yy: number, xEnd: number, yEnd: number): Point => {
    const x = mix(xx, xEnd, k), y = mix(yy, yEnd, k);
    const rad = pose.flex * (s === 1 ? 1 : -0.73) * min(1, (x * x + y * y) / 45500);
    return [x * cos(rad) - y * sin(rad), x * sin(rad) + y * cos(rad)];
  };
  type Curve = [number, number, number, number];
  const l = (...v: Curve) => bend(-1, left, ...v), r = (...v: Curve) => bend(1, right, ...v);
  const bez = (a: Point, b: Point, d: Point) => p.bezierCurveTo(...a, ...b, ...d);
  p.moveTo(0, 0);
  bez(l(-38, -1, -36, 0), l(-52, -28, -56, -42), l(-109, -36, -133, -35));
  bez(l(-189, -47, -207, -31), l(-164, -122, -164, -116), l(-104, -130, -104, -111));
  bez(l(-68, -134, -67, -109), l(-44, -119, -47, -89), l(-25, -93, -24, -65));
  bez(r(-13, -145, 4, -105), r(61, -213, 87, -113), r(138, -210, 153, -64));
  bez(r(223, -207, 222, -12), r(225, -125, 189, 60), r(152, -83, 130, 29));
  bez(r(90, -47, 62, -7), r(54, -55, 52, -22), [20, -10]);
  bez([13, -4], [8, 0], [0, 0]);
  p.closePath();
  const high = -204 + 112 * right;
  fill(ctx, p, linear(ctx, 3, high, 36, 12 + 16 * right, '#f4ffa9', [0.41, '#e3fb55'], [0.74, '#c8f12a'], '#a0d416'));
  ctx.clip(p);
  shade(ctx, -105, -112 + 18 * left, 118, 69, '255,255,189', 0.92);
  shade(ctx, -127, -77, 111, 61, '229,255,80', 0.68);
  shade(ctx, 105, high + 22, 123, 58, '255,255,173', 0.71, -0.55 + 1.11 * right);
  shade(ctx, 129, -77 + 107 * right, 160, 33, '135,184,6', 0.34, -0.44 + 0.77 * right);
  shade(ctx, -3, -12, 58, 40, '231,255,76', 0.84);
  shade(ctx, -7, 0, 42, 9, '101,156,11', 0.41);
  ctx.restore();
}

export function drawFace(ctx: Context, pose: Omit<Reaction, 'paw'>, night: boolean, touch: TouchMotion, joy = !night) {
  const { x, h, width: w, roll } = pose;
  const p = new Path2D();
  const peak = x + roll * 66;
  p.moveTo(-w - 42, 74);
  p.bezierCurveTo(-w - 8, 6, -w, -h * 0.24, -w * 0.91 + x * 0.34, -h * 0.45);
  p.bezierCurveTo(-w * 0.78 + x, -h * 0.86, peak - w * 0.43, -h, peak, -h);
  p.bezierCurveTo(peak + w * 0.51, -h, w * 0.855 + x * 0.48, -h * 0.66, w * 0.961 + x * 0.29, -h * 0.29);
  p.bezierCurveTo(w, -h * 0.14, w - 4, -4, w + 28, 64);
  p.lineTo(-w - 42, 74);
  p.closePath();
  const stemX = peak - 12 + roll * 53, stemY = -h + 21;
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = radial(ctx, peak - 52, -h + 51, h * 0.45 + 237, '#fff2f8', [0.34, '#f1dfff'], [0.68, '#dbbdfd'], [0.9, '#c19ff4'], '#af86eb');
  ctx.fillRect(-410, -450, 820, 540);
  shade(ctx, peak - 87, -h + 37, 176, 49, '255,255,234', 0.96, -0.38);
  shade(ctx, x + 33, -0.57 * h, 198, 140, '255,255,255', 0.34);
  shade(ctx, w - 4, -h * 0.47, 59, 179, '120,79,199', 0.23, -0.46);
  shade(ctx, -w, -h * 0.35, 43, 201, '255,236,250', 0.65, 0.41);
  shade(ctx, x, -4, 285, 124, '142,91,216', 0.36);
  shade(ctx, x, 5, 210, 42, '89,46,160', 0.32);
  shade(ctx, stemX, stemY + 6, 91, 36, '165,187,45', 0.63, -0.17);
  shade(ctx, stemX, stemY + 4, 43, 14, '118,150,13', 0.51, -0.13);
  if (pose.droop > 0.38) {
    shade(ctx, stemX + 99, stemY + 3, 117, 38, '143,149,47', pose.droop * 0.29, 0.14);
  }
  for (const side of [-1, 1]) {
    const ax = pose.yaw + side * 0.378, R = 233;
    const ex = R * sin(ax);
    const ey = -0.44 * h - 19 + pose.pitch;
    const px = x + ex * cos(roll), py = ey + ex * sin(roll);
    shade(ctx, px + side * 36, py + 37, 55, 24, '255,159,190', 0.095 + 0.085 * pose.closed, roll);
    // A sleeping Nép can smile or stir without opening either eye.
    const shut = night ? pose.closed : max(pose.closed * (1 - touch.active), side < 0 ? touch.left : touch.right);
    blush(ctx, px + side * 36, py + 44 + 29 * (1 - shut), roll, touch.pink);
    ctx.save();
    ctx.translate(px, py);
    if (!night) ctx.scale(1 + 0.13 * touch.wide, 1 + 0.12 * touch.wide);
    drawEyelid(ctx, 0, 0, roll + 0.035 * side, shut, joy, pose.yaw);
    ctx.restore();
  }
  ctx.restore();
  drawSprout(ctx, stemX, stemY, pose);
}

function drawPaw(ctx: Context, side: number, pose: Reaction, night: boolean, touch: TouchMotion) {
  const paw = pose.paw(side);
  const moving = side * touch.side > 0;
  const wave = moving ? touch.lift : 0;
  const x = paw.x + (moving ? (night ? 19 : 33) * touch.wave : 0);
  const y = paw.y - wave * (night ? 40 : 86);
  const pressure = paw.pressure + touch.grip * 0.45 - 0.46 * wave;
  // The sleeping pose grips the card's rounded corner. The banner is flat.
  const angle = night ? Math.asin(max(0, x + 68) / 392) : 0;
  const floor = 392 * (cos(angle) - 1);
  const lift = max(-y, 0), p = clamp(pressure);
  shade(ctx, x - 3, floor + 16, 77 + lift * 0.22, 35 + lift * 0.15, '18,9,38', 0.5 * exp(-lift * 0.035));
  if (!night) shade(ctx, x + 1, 10, 57, 11, '21,6,29', 0.32 * exp(-lift * 0.053));
  ctx.save();
  ctx.translate(x, floor + y);
  ctx.rotate(night ? -angle : side * 0.19);
  ctx.scale(1 + 0.098 * p, 1 - 0.218 * p);
  const radius = night ? 43 : 46;
  shade(ctx, -5, 9, radius * 1.34, radius * 1.25, '73,28,134', 0.24);
  ellipse(ctx, 0, 0, radius, radius * 1.03, radial(ctx, -radius * 0.34, -radius * 0.82, radius * 1.91, '#fff4ff', '#e2c8ff', [0.72, '#caa9f6'], '#ab82dd'));
  shade(ctx, -16, -27, 27, 13, '255,255,255', 0.29, -0.52);
  ctx.restore();
  if (moving) motionLines(ctx, x, floor + y, side < 0 ? -2.3 : 0.01, touch.arc);
}

function drawDream(ctx: Context, t: number) {
  if (t < 2 || t >= 6) return;
  for (const [i, start] of [2.01, 2.77, 3.51, 4.39].entries()) {
    const v = (t - start) / 1.59;
    if (v <= 0 || v >= 1) continue;
    ctx.save();
    ctx.globalAlpha = step(v, 0, 0.22) * (1 - step(v, 0.59, 1)) * 0.91;
    ctx.translate(156 + 83 * v + 13 * sin(v * 4 + i * 1.3), -368 - 189 * v);
    ctx.rotate(0.22 * sin(3.9 * v + i + 2) - 0.17);
    const size = (i % 2 ? 37 : 29) * (1 + v * 0.4);
    ctx.scale(size, size);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.249;
    ctx.strokeStyle = i % 2 ? '#f6f4df' : '#f1dcff';
    ctx.beginPath();
    ctx.moveTo(-0.42, -0.44);
    ctx.quadraticCurveTo(0.13, -0.51, 0.44, -0.46);
    ctx.lineTo(-0.41, 0.43);
    ctx.quadraticCurveTo(0.07, 0.36, 0.45, 0.43);
    ctx.stroke();
    ctx.restore();
  }
}

function drawStars(ctx: Context, t: number) {
  if (t < 1.1 || t >= 2.8) return;
  const points: [number, number, number, number, number, number, string][] = [
    [-1, 1.11, 0.91, 291, 274, 39, '#ffdf77'], [1, 1.21, 0.91, 283, 303, 34, '#e6c6ff'],
    [-1, 1.36, 0.73, 361, 166, 19, '#e7f776'], [1, 1.44, 0.81, 376, 207, 22, '#fff7c7'],
    [-1, 1.82, 0.79, 213, 393, 26, '#efe5ff'], [1, 1.92, 0.87, 299, 331, 31, '#fbec94']
  ];
  for (const [s, start, dur, dx, dy, r, color] of points) {
    const v = (t - start) / dur;
    if (v <= 0 || v >= 1) continue;
    const launch = 1 - (1 - v) ** 3;
    ctx.save();
    ctx.translate(s * (dx - 83 + 83 * launch), -dy + 105 - 145 * launch + 53 * v * v);
    ctx.rotate(s * (v - 0.32) * 1.25);
    const pop = step(v, 0, 0.28) * (1 - step(v, 0.45, 1));
    ctx.globalAlpha = pop;
    ctx.scale(r * pop, r * pop * 1.11);
    shade(ctx, 0, 0, 2.4, 2.4, s < 0 ? '255,246,137' : '234,206,255', 0.17);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -1.04);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(0.13, -0.13, 1.04, 0);
      ctx.rotate(PI / 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// The face is behind the rim and the paws are in front of it.
function drawReaction(ctx: Context, pose: Reaction, t: number, night: boolean, touch: TouchMotion) {
  const energy = night ? 0.52 : 0.86;
  pose.sway += energy * touch.bend;
  pose.flex += energy * touch.flex;
  pose.roll += energy * touch.roll;
  pose.x += energy * touch.dx;
  pose.width *= 1 + energy * touch.stretch;
  pose.h *= 1 - energy * touch.squeeze + 0.14 * touch.pop;
  pose.droop = clamp(pose.droop - (night ? 0.42 * touch.wide : 0));
  ctx.save();
  ctx.beginPath();
  if (night) ctx.roundRect(-1476, -1800, 1800, 1800, 392);
  else ctx.rect(-450, -560, 900, 560);
  ctx.clip();
  shade(ctx, pose.x, -116, 346, 259, '24,10,41', 0.24);
  ctx.save();
  const duck = night ? 0.71 * touch.hide + 0.18 * touch.peek : 0.83 * touch.hide + 0.39 * touch.peek;
  ctx.translate(0, pose.h * duck);
  drawFace(ctx, pose, night, touch);
  ctx.restore();
  if (night) drawDream(ctx, t);
  else drawStars(ctx, t);
  ctx.restore();
  drawPaw(ctx, -1, pose, night, touch);
  drawPaw(ctx, 1, pose, night, touch);
}

export function drawSleep(ctx: Context, t: number, touch: TouchMotion) {
  drawReaction(ctx, sleepPose(t), t, true, touch);
}

export function drawCelebration(ctx: Context, t: number, touch: TouchMotion) {
  drawReaction(ctx, cheerPose(t), t, false, touch);
}
