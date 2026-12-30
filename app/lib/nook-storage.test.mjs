import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SNAPSHOT } from './nook-state.ts';
import { createNookStore, STORAGE_KEY } from './nook-storage.ts';

function setup(t) {
  const writes = [];
  class MemoryStorage {
    getItem(key) { return this[key] ?? null; }
    setItem(key, value) { this[key] = value; }
    removeItem(key) { delete this[key]; }
  }
  const storage = new MemoryStorage();
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request: async (_name, callback) => { writes.push(callback); },
  } });
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
    if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
    else delete navigator.locks;
  });

  const initial = DEFAULT_SNAPSHOT();
  storage.setItem(STORAGE_KEY, JSON.stringify(initial));
  function open() {
    const raw = storage.getItem(STORAGE_KEY);
    let latest = JSON.parse(raw);
    const store = createNookStore(latest, raw, false, (value) => { latest = value; }, () => {});
    return { store, current: () => latest };
  }
  function flush() { while (writes.length) writes.shift()(); }
  return { storage, initial, open, flush };
}

test('a stale tab independently changing settings preserves a concurrent note', (t) => {
  const { open, flush, initial } = setup(t);
  const a = open();
  const b = open();
  const note = { ...initial.notes[0], content: 'Saved from tab A' };
  a.store.editNote(note);
  b.store.update((current) => ({ ...current, settings: { ...current.settings, dark: true } }));
  flush();
  const disk = open().current();
  assert.equal(disk.notes[0].content, note.content);
  assert.equal(disk.settings.dark, true);
  a.store.sync();
  flush();
  assert.deepEqual(a.current(), disk);
});

test('a reload while the writer waits for its lock recovers the final edit exactly once', (t) => {
  const { open, flush, storage, initial } = setup(t);
  const first = open();
  for (const content of ['draft', 'final']) first.store.editNote({ ...initial.notes[0], content });
  first.store.dispose();
  const reopened = open();
  reopened.store.sync();
  flush();
  assert.equal(reopened.current().notes[0].content, 'final');
  assert.deepEqual(Object.keys(storage), [STORAGE_KEY]);
});

test('a draft consumed by a replacement cannot reappear when the old tab next writes', (t) => {
  const { open, flush, initial } = setup(t);
  const replacing = open();
  const editing = open();
  replacing.store.sync();
  editing.store.editNote({ ...initial.notes[0], content: 'before reset' });
  let rollback;
  replacing.store.replace(initial, (previous) => { rollback = previous; });
  flush();
  assert.equal(rollback.notes[0].content, 'before reset');
  assert.equal(open().current().notes[0].content, '');
});
