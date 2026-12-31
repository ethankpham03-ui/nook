import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWakeTracker, LAST_WAKE_KEY } from './nep-encounters.ts';
import { WAKE_SECONDS, wakeAt } from './nep-wake.ts';

test('preparing a hidden Nép does not consume the first encounter, even across tabs', () => {
  const records = new Map<string, string>();
  const storage = () => ({
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => records.set(key, value),
  });
  const home = createWakeTracker(storage);
  const focus = createWakeTracker(storage);
  const today = '2026-12-31';
  assert.equal(home.pending(today), true);
  assert.equal(records.size, 0);
  assert.equal(focus.claim(today), true);
  assert.equal(home.claim(today), false);
  assert.equal(focus.claim(today), false);
  assert.equal(createWakeTracker(storage).claim(today), false);
  assert.equal(home.claim('2027-01-01'), true);
  assert.equal(focus.claim('2027-01-01'), false);
  assert.deepEqual([...records], [[LAST_WAKE_KEY, '2027-01-01']]);
});

test('blocked storage and write failures retain a single encounter within the page', () => {
  for (const storage of [
    () => { throw new Error('blocked'); },
    () => ({ getItem: () => null, setItem: () => { throw new Error('full'); } }),
  ]) {
    const tracker = createWakeTracker(storage);
    assert.equal(tracker.claim('2026-12-30'), true);
    assert.equal(tracker.claim('2026-12-30'), false);
    assert.equal(tracker.claim('2026-12-31'), true);
  }
});

test('every daytime pose wakes from closed eyes and drooping leaves, then releases to idle', () => {
  for (const pose of ['float', 'edge', 'headphones'] as const) {
    const start = wakeAt(0, pose);
    assert.equal(start.motion.left, 1);
    assert.equal(start.motion.right, 1);
    assert.ok(start.droop > 0.9);
    const rub = wakeAt(1.7, pose);
    assert.equal(rub.rub, 1);
    assert.ok(rub.motion.left !== rub.motion.right);
    const stretch = wakeAt(3.4, pose);
    assert.equal(stretch.effort, 1);
    assert.equal(stretch.motion.joy, 1);
    const end = wakeAt(WAKE_SECONDS, pose);
    assert.equal(end.motion.active, 0);
    assert.equal(end.motion.left, 0);
    assert.equal(end.motion.right, 0);
    assert.ok(end.droop < 0.01);
  }
});
