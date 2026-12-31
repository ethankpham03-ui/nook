import { type Context, gesture, mix, pulse, roundPaw, shade, spring, step } from './nep-drawing.ts';
import { REST, type NepPose } from './nep-touch.ts';

const { sin, PI, max } = Math;
export const WAKE_SECONDS = 6;

// One sequence for the three daytime poses. Let the normal idle motion take
// over during the last blink instead of starting a second animation clock.
export function wakeAt(t: number, pose: NepPose) {
  const active = 1 - step(t, 5.22, WAKE_SECONDS);
  const sleep = 1 - step(t, 0.74, 2.95);
  const peek = gesture(t, 0.72, 1.29, 1.59, 2.17);
  const rub = gesture(t, 1.1, 1.54, 2.12, 2.52);
  const wiggle = rub * sin((t - 1.5) * 2 * PI / 0.42);
  const tuck = pulse(t, 2.43, 0.21);
  const reach = gesture(t, 2.44, 3.21, 3.55, 4.32);
  const effort = gesture(t, 2.58, 3.17, 3.51, 4.17);
  const drop = spring(t, 3.78, 10.52, 2.82);
  const tilt = gesture(t, 4.36, 5.16, 5.39, 6.64);
  const breath = sin(3 * t + 0.15);
  const turn = -0.23 * sleep + 0.105 * rub + 0.053 * wiggle - 0.048 * effort - 0.14 * tilt + 0.037 * breath;
  const droop = max(0, 0.99 - 0.2 * peek + 0.045 * wiggle - 0.99 * step(t, 2.26, 3.27) + 0.08 * drop);
  const press = 0.19 * sleep - 0.028 * breath + 0.132 * tuck - 0.168 * effort + 0.094 * drop;
  const blink = max(1 - step(t, 0.85, 1.47), 0.42 * peek, gesture(t, 2.05, 2.4, 3.65, 4.11),
    gesture(t, 4.65, 4.76, 4.82, 4.96), gesture(t, 5.06, 5.15, 5.19, 5.30));
  const edge = pose === 'edge';
  const floating = pose === 'float';
  const motion = {
    ...REST, active,
    left: max(blink, edge ? 0.27 * rub : rub),
    right: max(blink, edge ? rub : 0.27 * rub),
    joy: gesture(t, 2.3, 2.82, 3.63, 4.12),
    pink: active * (0.13 + 0.56 * reach + 0.32 * rub),
    roll: active * turn * (floating ? 1.8 : 0.73),
    bend: active * (0.047 * sin(t * 2.2) + 0.16 * tuck - 0.23 * spring(t, 2.91, 11.62, 2) + 0.114 * drop),
    flex: active * (0.048 * sin(t * 2.2 - 0.54) + 0.34 * spring(t, 3.06, 12.27, 2.37) + 0.13 * drop),
    press: active * press * 3,
    squeeze: active * press * (edge ? 0.45 : 0.63),
    stretch: active * (0.057 * sleep + 0.08 * tuck - 0.097 * effort + 0.042 * drop),
    dx: active * (edge ? 13 * sleep - 15 * effort : -10 * rub + 6 * wiggle - 6 * tilt),
    dy: active * (12 * sleep + 14 * tuck - 9 * effort + 11 * drop),
    grip: edge ? tuck + 0.49 * sleep : 0,
  };
  return { t, motion, sleep, wiggle, rub, effort, tuck, drop, turn, droop, press, breath };
}

export type Wake = ReturnType<typeof wakeAt>;

// The paws relax under the cheeks, rub one eye, then stretch out to the sides.
export function drawWakePaws(ctx: Context, wake: Wake) {
  const { t, rub, wiggle, tuck, sleep, effort } = wake;
  for (const side of [-1, 1]) {
    const f = side < 0 ? rub : 0;
    const u = gesture(t - side * 0.048, 2.39, 3.26, 3.56, 4.48);
    const arm = mix(0.19, 1.25, u);
    const pull = step(t, 3.97 + side * 0.04, 4.54 + side * 0.04);
    const x = mix(side * (119 + 105 * sin(arm) + 3 * u + 16 * sin(u * PI) - 43 * pull), -83 + 12 * wiggle, f);
    const y = mix(91 - 206 * u + 16 * sin(u * PI) + side * 12 * u - 11 * tuck + 33 * pull, -4 + 11 * wiggle, f);
    const r = (40 + 10 * u + 6 * f) * (1 - pull);
    roundPaw(ctx, x, y, r, 0.46 * sleep + 0.051 * effort, side * 0.27 + 0.13 * wiggle);
  }
}

export function drawDawn(ctx: Context, t: number, pose: NepPose) {
  if (t >= 4.18) return;
  const edge = pose === 'edge';
  ctx.save();
  if (edge) ctx.translate(219, 405);
  else if (pose === 'headphones') ctx.translate(295, 465);
  else ctx.translate(322, 445);
  for (const [i, delay] of [-0.67, -0.04, 0.49].entries()) {
    const p = (t - delay) / 1.32;
    if (p <= 0 || p >= 1) continue;
    ctx.save();
    ctx.translate((edge ? -1 : 1) * (123 + 106 * p + 17 * sin(2 * PI * p + i)), -164 - 196 * p);
    ctx.globalAlpha = gesture(p, 0, 0.22, 0.65, 1) * (1 - step(t, 0.96, 1.48));
    ctx.rotate(0.14 * sin(5 * p + i) - 0.23);
    const s = 30 + 18 * p;
    ctx.scale(s, s);
    ctx.strokeStyle = '#f7eaff';
    ctx.lineWidth = 0.23;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.42, -0.45);
    ctx.quadraticCurveTo(0.05, -0.52, 0.41, -0.46);
    ctx.lineTo(-0.41, 0.43);
    ctx.quadraticCurveTo(0.04, 0.37, 0.45, 0.43);
    ctx.stroke();
    ctx.restore();
  }

  const pop = gesture(t, 2.84, 3.17, 3.72, 4.18);
  if (pop > 0) {
    for (const side of edge ? [-1] : [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(side * (edge ? 115 : 133), edge ? -215 : -266);
        ctx.rotate(side * (0.54 + 0.345 * i + 0.048 * sin(6 * t)));
        const length = pop * (i === 1 ? 47 : 29);
        const start = 101 + step(t, 2.91, 4.21) * 30 + 6 * i;
        ctx.globalAlpha = pop * (i === 1 ? 1 : 0.79);
        ctx.lineCap = 'round';
        ctx.lineWidth = i === 1 ? 13 : 10;
        ctx.strokeStyle = i === 1 ? '#fff7b4' : '#ffda72';
        ctx.beginPath();
        ctx.moveTo(0, -start);
        ctx.lineTo(0, -start - length);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  const release = step(t, 2.37, 3.34);
  if (release > 0 && release < 1) shade(ctx, -23, -272, 309, 231, '255,247,152', 0.11 * sin(release * PI));
  ctx.restore();
}
