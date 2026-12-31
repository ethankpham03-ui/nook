import { type Context, fill, gesture, mix, pulse, radial, roundPaw, shade, spring, step } from './nep-drawing';
import { drawFace } from './nep-reactions';
import { REST } from './nep-touch';

const { sin, cos, PI, sqrt, max, min } = Math;

export const GREETING_SECONDS = 6;

export function drawGreeting(ctx: Context, t: number) {
  const lift = step(t, 0.26, 1.12), shy = 1 - lift;
  const hop = spring(t, 0.96, 10, 3);
  const bow = pulse(t, 3.68, 0.24) - 0.34 * pulse(t, 4.05, 0.21);
  const up = gesture(t, 1.06, 1.55, 3.03, 3.59);
  const wave = sin((t - 1.44) * 2 * PI / 0.627) * gesture(t, 1.22, 1.61, 2.9, 3.31);
  const smile = gesture(t, 1.47, 1.76, 2.54, 2.94);
  const settle = spring(t, 3.38, 11, 3.5);
  const curious = gesture(t, 4.16, 4.96, 5.24, 6.35);
  const blink = (center: number, width: number) => gesture((t - center) / width, -0.115, -0.016, 0.034, 0.162);
  const pose = {
    x: -15 * shy - 24 * up - 3 * wave + 5 * curious,
    h: 356 - 112 * shy + 4 * sin(t * 3 - 0.8) + 30 * hop - 30 * bow + 6 * wave,
    width: 283 - 20 * shy + 6 * bow - 10 * hop,
    roll: -0.135 * shy - 0.121 * up + 0.035 * wave + 0.04 * hop + 0.078 * curious - 0.053,
    pitch: 4 * shy - 7 * lift + 7 * bow,
    yaw: -0.025 * shy + 0.07 * up + 0.027 * wave + 0.04 * curious,
    droop: min(1, 0.68 * (1 - step(t, 0.48, 1.26)) + 0.17 * bow + 0.04),
    sway: 0.06 * sin(3 * t) - 0.105 * up + 0.052 * wave + 0.16 * settle + 0.23 * spring(t, 0.63, 9.8, 2.42),
    flex: 0.39 * spring(t, 0.82, 10.9, 2.45) + 0.026 * sin(t * 3 - 0.7) + 0.073 * wave + 0.14 * settle,
    closed: max(blink(0.235, 0.88), smile, blink(3.69, 1.36), blink(5.38, 0.91)),
  };

  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(width / 800, height / 680);
  ctx.translate(0, 302);
  shade(ctx, 0, -270, 365, 341, '46,18,95', 0.28);
  ctx.save();
  const hole = new Path2D();
  hole.arc(0, -302, 302, 0, PI * 2);
  ctx.clip(hole);
  fill(ctx, hole, radial(ctx, 84, -164, 461, '#454c34', '#272b24', '#191d1a'));
  shade(ctx, -168, -169, 388, 330, '167,186,54', 0.12);
  shade(ctx, 0, -70, 317, 364, '12,4,29', 0.54);
  const pink = 0.13 + 0.82 * gesture(t, 1, 1.72, 2.94, 3.91);
  drawFace(ctx, pose, false, { ...REST, pink }, smile > 0.001);
  ctx.restore();

  // The lower paw stays on the circular rim while the other waves in front.
  for (const side of [-1, 1]) {
    const grip = side > 0 ? up : 0;
    const x0 = side * (155 + 9 * shy) + 3 * bow;
    const floor = sqrt(302 * 302 - x0 * x0) - 302;
    const theta = 0.08 + 0.38 * wave;
    const x = mix(x0, 226 + 104 * sin(theta), grip);
    const y = mix(floor, -107 - 104 * cos(theta) + 6 * wave, grip);
    const radius = 46 + 12 * grip;
    shade(ctx, x0 - 3, floor + 9, 63, 39, '47,15,87', 0.32 * (1 - grip), -side * 0.53);
    roundPaw(ctx, x, y, radius, (0.4 + 0.25 * bow - 0.21 * hop) * (1 - grip), mix(-side * 0.51, theta, grip));
    if (grip <= 0.04) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(theta * 0.5);
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.globalAlpha = grip * (0.51 + 0.38 * (1 - wave * wave)) * (1 - i * 0.19);
      ctx.strokeStyle = i ? '#9f72eb' : '#7954c3';
      ctx.lineWidth = 10 - 2 * i;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 24 + i * 24, -1 + i * 0.22, 0.11 - i * 0.07);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
