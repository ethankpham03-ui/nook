export type Context = CanvasRenderingContext2D;
export type Point = [number, number];
type ColorStop = string | [number, string];

const { min, max, exp } = Math;
const TAU = Math.PI * 2;

export function ease(x: number) {
  const u = max(0, min(x, 1));
  return u ** 3 * (10 + u * (-15 + 6 * u));
}

export const step = (t: number, start: number, end: number) => ease((t - start) / (end - start));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function spring(t: number, start: number, speed: number, damping: number) {
  const u = max(0, t - start);
  return Math.sin(speed * u) * exp(-u * damping);
}

export function gesture(t: number, start: number, peak: number, release: number, end: number) {
  return ease((t - start) / (peak - start)) - ease((t - release) / (end - release));
}

export function pulse(t: number, center: number, width: number) {
  return exp(-(((t - center) / width) ** 2));
}

function stops(gradient: CanvasGradient, colors: ColorStop[]) {
  colors.forEach((entry, i) => {
    if (Array.isArray(entry)) gradient.addColorStop(...entry);
    else gradient.addColorStop(i / (colors.length - 1), entry);
  });
  return gradient;
}

export function linear(ctx: Context, x: number, y: number, x2: number, y2: number, ...colors: ColorStop[]) {
  return stops(ctx.createLinearGradient(x, y, x2, y2), colors);
}

export function radial(ctx: Context, x: number, y: number, radius: number, ...colors: ColorStop[]) {
  return stops(ctx.createRadialGradient(x, y, 0, x, y, radius), colors);
}

export function fill(ctx: Context, path: Path2D, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.fill(path);
}

export function ellipse(ctx: Context, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

export function shade(ctx: Context, x: number, y: number, width: number, height: number, rgb: string, opacity: number, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(width, height);
  ellipse(ctx, 0, 0, 1, 1, radial(ctx, 0, 0, 1,
    `rgba(${rgb},${opacity})`, [0.56, `rgba(${rgb},${opacity * 0.39})`], `rgba(${rgb},0)`,
  ));
  ctx.restore();
}

export function roundPaw(ctx: Context, x: number, y: number, r: number, pressure: number, angle: number) {
  if (r < 0.45) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1 + 0.11 * pressure, 1 - 0.22 * pressure);
  shade(ctx, -5, 10, r * 1.35, r * 1.33, '66,25,131', 0.28);
  ellipse(ctx, 0, 0, r, r * 1.034, radial(ctx, -r * 0.34, -r * 0.85, r * 1.95,
    '#fff5fd', '#e4c9ff', [0.72, '#caa8f8'], '#ab82dd'));
  shade(ctx, -r * 0.34, -r * 0.57, r * 0.6, r * 0.33, '255,255,255', 0.39, -0.58);
  ctx.restore();
}
