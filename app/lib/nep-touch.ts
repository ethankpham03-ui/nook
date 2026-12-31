import { ease, gesture, pulse } from './nep-drawing.ts';

export const NEP_FRAMES = {
  // The extra space to the left of the 560-unit grip holds the heart.
  edge: { width: 720, height: 700, offsetX: 160, offsetY: 56 },
  headphones: { width: 680, height: 680, offsetX: 40, offsetY: 28 },
  float: { width: 640, height: 884, offsetX: 0, offsetY: 104 },
  sleep: { width: 812, height: 720, offsetX: 488, offsetY: 640 },
  celebrate: { width: 900, height: 650, offsetX: 450, offsetY: 560 },
} as const;

export type NepPose = keyof typeof NEP_FRAMES;
export const TOUCH_TIMING = {
  leaf: { duration: 1.6, still: 0.39 },
  cheek: { duration: 1.85, still: 0.81 },
  paw: { duration: 1.66, still: 0.46 },
  peek: { duration: 2.12, still: 1.49 },
};
export type NepTouch = { kind: keyof typeof TOUCH_TIMING; side?: -1 | 1 };
export type Tap = { x: number; y: number; time: number };

export function isDoubleTap(first: Tap | null, next: Tap) {
  return first !== null && next.time - first.time < 335
    && Math.hypot(next.x - first.x, next.y - first.y) < 32;
}

// Use illustration coordinates, independent of CSS size and backing resolution.
// Give the small paws generous targets, including the ear cups and slime's sides.
export function touchAt(pose: NepPose, x: number, y: number): NepTouch {
  switch (pose) {
    case 'edge':
      if (Math.hypot(x - 492, y - 307) < 93) return { kind: 'paw', side: 1 };
      if (Math.hypot(x - 487, y - 560) < 99) return { kind: 'paw', side: -1 };
      return { kind: y < Math.max(177, Math.min(345, 381 - x * 0.54)) ? 'leaf' : 'cheek' };
    case 'float':
    case 'headphones': {
      const center = pose === 'float' ? 320 : 295;
      if (y < 272) return { kind: 'leaf' };
      if (Math.abs(x - center) > 145) return { kind: 'paw', side: x < center ? -1 : 1 };
      return { kind: 'cheek' };
    }
    case 'sleep':
    case 'celebrate':
      if (y < (pose === 'sleep' ? -205 : -245)) return { kind: 'leaf' };
      if (Math.abs(x) > 68 && (y > -92 || (x > 0 && pose === 'sleep' && y > -144) || Math.abs(x) > 192)) {
        return { kind: 'paw', side: x < 0 ? -1 : 1 };
      }
      return { kind: 'cheek' };
  }
}

export const REST = {
  active: 0, press: 0, stretch: 0, squeeze: 0, dx: 0, dy: 0, roll: 0, gaze: 0,
  bend: 0, flex: 0, flap: 0, wide: 0, joy: 0, pink: 0, left: 0, right: 0,
  lift: 0, wave: 0, side: 1, grip: 0, hide: 0, peek: 0, pop: 0,
  rustle: 0, gleam: 0, heart: 0, rise: 0, arc: 0, sparkle: 0,
};
export type TouchMotion = typeof REST;

// Sample one short gesture on top of the independent idle/session clock.
export function touchMotion({ kind, side = 1 }: NepTouch, t: number): TouchMotion {
  const end = TOUCH_TIMING[kind].duration;
  if (t <= 0 || t >= end) return REST;
  const active = gesture(t, 0, 0.15, end - 0.31, end);
  const press = gesture(t, 0, 0.11, 0.13, 0.32);
  const spring = pulse(t, 0.33, 0.117) * ease((t - 0.11) / 0.21);
  const m = { ...REST, active, press, side, grip: press * 0.72 };
  switch (kind) {
    case 'leaf': {
      const perk = gesture(t, 0.12, 0.36, 0.77, 1.27);
      const flutter = (delay: number) => {
        const u = Math.max(0, t - delay);
        return Math.sin(16.6 * u) * Math.exp(-2.65 * u) * ease(u / 0.063) * active;
      };
      m.stretch = 0.05 * press - 0.02 * spring;
      m.squeeze = 0.116 * press - 0.032 * spring;
      m.dy = 21 * press + 8 * perk;
      m.dx = 6 * press - 19 * perk;
      m.roll = 0.071 * press - 0.12 * perk;
      m.gaze = -0.041 * perk;
      m.wide = perk;
      m.left = m.right = Math.max(press, gesture(t, 0.9, 1, 1.06, 1.21));
      m.bend = 0.41 * flutter(0);
      m.flex = 0.29 * flutter(0.063);
      m.flap = -0.33 * flutter(0.102);
      m.rustle = pulse(t, 0.274, 0.096) + 0.57 * pulse(t, 0.68, 0.104);
      m.gleam = gesture(t, 0.28, 0.47, 0.55, 0.95);
      break;
    }
    case 'cheek': {
      const nest = gesture(t, 0.11, 0.52, 1.02, 1.69);
      m.stretch = -0.139 * press + 0.064 * nest + 0.019 * spring;
      m.squeeze = -0.049 * press + 0.064 * nest;
      m.dx = -14 * nest;
      m.dy = 10 * nest - 6 * press;
      m.gaze = -0.05 * nest;
      m.roll = -0.105 * press + 0.165 * nest;
      m.bend = -0.18 * press + 0.093 * spring - 0.078 * gesture(t, 0.53, 0.78, 1, 1.52);
      m.flex = -0.1 * spring + 0.05 * nest;
      m.flap = 0.094 * nest;
      m.pink = gesture(t, 0.09, 0.52, 1.13, 1.81);
      m.left = m.right = gesture(t, 0.075, 0.31, 1.1, 1.48);
      m.joy = gesture(t, 0, 0.19, 1.41, 1.73);
      m.grip += 0.38 * nest;
      m.heart = gesture(t, 0.32, 0.58, 1.17, 1.59);
      m.rise = Math.max(0, Math.min(1, (t - 0.31) / 1.31));
      m.gleam = gesture(t, 0.6, 0.83, 0.86, 1.25);
      break;
    }
    case 'paw': {
      const greet = gesture(t, 0.055, 0.39, 1.07, 1.53);
      m.lift = gesture(t, 0.055, 0.31, 1.05, 1.39);
      m.wave = Math.sin((t - 0.215) * 2 * Math.PI / 0.384) * gesture(t, 0.13, 0.35, 1, 1.33);
      m.dx = -34 * greet;
      m.dy = 10 * greet + 4 * m.wave;
      m.gaze = -0.055 * greet;
      m.roll = 0.128 * greet + 0.021 * m.wave;
      m.bend = -0.135 * gesture(t, 0.14, 0.34, 0.39, 0.68) + 0.058 * m.wave;
      m.flap = 0.086 * m.wave;
      m.stretch = -0.046 * press + 0.026 * greet;
      m[side === 1 ? 'right' : 'left'] = gesture(t, 0.13, 0.35, 0.85, 1.22);
      m.joy = gesture(t, 0.01, 0.24, 1.14, 1.38);
      m.pink = 0.67 * greet;
      m.arc = pulse(t, 0.44, 0.122) + pulse(t, 0.819, 0.12);
      break;
    }
    case 'peek': {
      const hide = gesture(t, 0.043, 0.39, 0.55, 0.85);
      const peek = gesture(t, 0.55, 0.85, 1.04, 1.4);
      const pop = pulse(t, 1.42, 0.13) * ease((t - 1.1) / 0.3) - 0.28 * pulse(t, 1.64, 0.092);
      const bright = gesture(t, 1.085, 1.42, 1.6, 2.08);
      m.hide = hide;
      m.peek = peek;
      m.pop = pop;
      m.stretch = 0.045 * press - 0.1 * hide + 0.155 * pop;
      m.squeeze = 0.137 * hide + 0.092 * pop;
      m.roll = -0.088 * press + 0.17 * peek + 0.14 * pop;
      m.gaze = -0.076 * peek;
      m.dx = -7 * bright;
      m.dy = -13 * peek + 14 * hide;
      m.bend = 0.16 * hide - 0.104 * peek - 0.18 * pop + 0.117 * pulse(t, 1.61, 0.103);
      m.flex = -0.126 * pop;
      m.left = gesture(t, 0.012, 0.195, 0.5, 0.84);
      m.right = gesture(t, 0.02, 0.224, 1, 1.34);
      m.wide = 0.6 * peek + bright;
      m.grip += 0.7 * hide + 0.36 * peek + 0.57 * pop;
      m.pink = 0.82 * bright;
      m.sparkle = gesture(t, 1.24, 1.48, 1.59, 1.98);
      break;
    }
  }
  return m;
}

// Retarget from the last painted expression so a quick second tap never snaps to idle.
export function blendTouch(from: TouchMotion, to: TouchMotion, seconds: number) {
  if (from === REST || seconds >= 0.125) return to;
  const amount = ease(seconds / 0.125);
  const result = { ...to };
  for (const key of Object.keys(result) as (keyof TouchMotion)[]) {
    result[key] = from[key] + (to[key] - from[key]) * amount;
  }
  return result;
}
