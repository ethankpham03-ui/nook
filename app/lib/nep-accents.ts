import { type Context, ellipse, fill, linear, shade } from './nep-drawing';
import type { NepPose, TouchMotion } from './nep-touch';

export function blush(ctx: Context, x: number, y: number, tilt: number, amount: number) {
  if (amount < 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha *= amount;
  shade(ctx, 0, 0, 61, 30, '255,107,153', 0.6);
  shade(ctx, 0, 0, 36, 17, '255,143,158', 0.45);
  ctx.globalAlpha *= 0.49;
  for (const i of [-1, 0, 1]) ellipse(ctx, i * 12, 0, 2.6, 7.2, '#ff7396', 0.34);
  ctx.restore();
}

export function motionLines(ctx: Context, x: number, y: number, angle: number, amount: number) {
  if (amount < 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 65 + i * 32 + (1 - amount) * 14, -1.06 + i * 0.26, 0.07 - i * 0.08);
    ctx.strokeStyle = i ? '#deff72' : '#fffbc8';
    ctx.globalAlpha = amount * (1 - i * 0.09);
    ctx.lineWidth = 11 - i * 2;
    ctx.stroke();
  }
  ctx.restore();
}

function glint(ctx: Context, x: number, y: number, radius: number) {
  if (radius < 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.23);
  shade(ctx, 0, 0, radius * 1.65, radius * 1.65, '255,240,153', 0.28);
  ctx.scale(0.8 * radius, radius);
  fill(ctx, new Path2D('M0 -1 Q.14 -.13 1 0 Q.14 .14 0 1 Q-.14 .13 -1 0 Q-.14 -.13 0 -1Z'),
    linear(ctx, 0, -1, 0, 1, '#fffef4', '#fff4a1', '#ffd983'));
  ctx.restore();
}

// Anchor details in the empty space around each silhouette, away from the timer and copy.
const anchors = {
  edge: { heartX: -14, heartY: 363, leafX: 199, leafY: 91, starX: 34, starY: 327 },
  headphones: { heartX: 533, heartY: 227, leafX: 113, leafY: 114, starX: 528, starY: 155 },
  float: { heartX: 534, heartY: 264, leafX: 118, leafY: 116, starX: 543, starY: 165 },
  sleep: { heartX: -273, heartY: -213, leafX: -222, leafY: -317, starX: -263, starY: -206 },
  celebrate: { heartX: -269, heartY: -208, leafX: -186, leafY: -370, starX: -265, starY: -204 },
};

export function drawAccents(ctx: Context, pose: NepPose, m: TouchMotion) {
  const { heartX, heartY, leafX, leafY, starX, starY } = anchors[pose];
  if (m.heart > 0.001) {
    const right = pose === 'headphones' || pose === 'float';
    const direction = right ? 1 : -1;
    const x = heartX + direction * ((right ? 34 : 58) * m.rise + 14 * Math.sin(m.rise * Math.PI));
    const y = heartY - (right ? 153 : 203) * m.rise;
    const size = m.heart * (right ? 0.85 : 1) * (1 + 0.14 * Math.sin(m.rise * 2 * Math.PI));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(direction * (0.27 + 0.13 * Math.sin(m.rise * 2 * Math.PI)));
    ctx.scale(size, size);
    ctx.globalAlpha = m.heart;
    shade(ctx, 0, 0, 79, 69, '255,130,155', 0.21);
    fill(ctx, new Path2D('M0 48 C-12 41 -61 9 -57 -19 C-55 -46 -23 -59 0 -32 C21 -59 58 -47 57 -16 C56 10 19 39 0 48Z'),
      linear(ctx, -18, -52, 14, 42, '#ffe3d7', '#ff9bad', '#f37398'));
    ellipse(ctx, -32, -26, 10, 5.3, '#fff1e9', -0.53);
    ctx.restore();
    glint(ctx, x + (right ? 18 : -62), y + 62, 18 * m.gleam);
  } else {
    motionLines(ctx, leafX, leafY, Math.PI + 0.53, m.rustle);
    glint(ctx, leafX + (pose === 'edge' ? 251 : 380), leafY - 7, 26 * m.gleam);
  }
  glint(ctx, starX, starY, 39 * m.sparkle);
  glint(ctx, starX + (pose === 'edge' ? 73 : -75), starY - (pose === 'edge' ? 189 : 86), 24 * m.sparkle);
}
