import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  blendTouch, isDoubleTap, REST, touchAt, touchMotion, TOUCH_TIMING,
  type NepPose, type NepTouch,
} from './nep-touch.ts';

type Point = [number, number];
const samples: [NepPose, Point, Point, Point, Point][] = [
  ['edge', [328, 110], [258, 424], [487, 560], [492, 307]],
  ['headphones', [354, 155], [280, 429], [70, 457], [526, 448]],
  ['float', [306, 140], [318, 416], [124, 457], [502, 413]],
  ['sleep', [94, -267], [8, -108], [-136, 3], [132, -51]],
  ['celebrate', [-75, -332], [-27, -143], [-176, 0], [252, -96]],
];
for (const [pose, leaf, cheek, left, right] of samples) {
  test(`Nép on ${pose} distinguishes the sprout, cheek and both paw targets`, () => {
    assert.equal(touchAt(pose, ...leaf).kind, 'leaf');
    assert.equal(touchAt(pose, ...cheek).kind, 'cheek');
    assert.deepEqual(touchAt(pose, ...left), { kind: 'paw', side: -1 });
    assert.deepEqual(touchAt(pose, ...right), { kind: 'paw', side: 1 });
  });
}

test('double taps must be nearby in time and space', () => {
  const tap = { x: 24, y: 15, time: 1000 };
  assert.equal(isDoubleTap(null, tap), false);
  assert.ok(isDoubleTap(tap, { ...tap, x: 30, time: 1300 }));
  assert.equal(isDoubleTap(tap, { ...tap, time: 1350 }), false);
  assert.equal(isDoubleTap(tap, { ...tap, y: 60, time: 1100 }), false);
});

test('each gesture has a distinct still for reduced motion and returns to rest', () => {
  for (const kind of Object.keys(TOUCH_TIMING) as NepTouch['kind'][]) {
    const { duration, still } = TOUCH_TIMING[kind];
    const frame = touchMotion({ kind }, still);
    assert.ok(({ leaf: frame.wide, cheek: frame.heart, paw: frame.lift, peek: frame.sparkle })[kind] > 0.8);
    assert.equal(touchMotion({ kind }, 0), REST);
    assert.equal(touchMotion({ kind }, duration), REST);
    for (let t = 0; t < duration; t += 1 / 30) {
      const sample = touchMotion({ kind }, t);
      assert.ok(Object.values(sample).every(Number.isFinite));
      assert.ok(sample.stretch > -1 && sample.squeeze < 1);
    }
  }
});

test('a second tap starts from the displayed face and takes over without a queue', () => {
  const current = touchMotion({ kind: 'cheek' }, 0.16);
  const next = touchMotion({ kind: 'peek' }, 0.14);
  assert.deepEqual(blendTouch(current, REST, 0), current);
  assert.equal(blendTouch(current, next, 0.14), next);
  assert.ok(touchMotion({ kind: 'peek' }, 0.5).hide > 0.95);
});
