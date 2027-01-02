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
  replacing.store.replace(initial, 'reset', (previous) => { rollback = previous; });
  flush();
  assert.equal(rollback.notes[0].content, 'before reset');
  assert.equal(open().current().notes[0].content, '');
});

test('reset removes legacy and rollback copies, preserving unrelated keys and a memory-only undo', (t) => {
  const { open, flush, initial, storage } = setup(t);
  const tab = open();
  tab.store.editNote({ ...initial.notes[0], content: 'private text' });
  flush();
  storage.setItem('nook.local.v1', 'private text');
  storage.setItem('nook.rollback.v2', 'private text');
  storage.setItem('nook.pending-note.v2.0000000000000001.old', '{broken');
  storage.setItem('unrelated', 'keep me');
  let undo;
  tab.store.replace(initial, 'reset', (previous) => { undo = previous; });
  assert.equal(undo, undefined);
  flush();
  assert.deepEqual(Object.keys(storage).sort(), [STORAGE_KEY, 'unrelated']);
  assert.equal(storage.getItem('unrelated'), 'keep me');
  assert.equal(JSON.stringify(storage).includes('private text'), false);
  assert.equal(open().current().notes[0].content, '');
  assert.equal(undo.notes[0].content, 'private text');
  tab.store.update(() => undo);
  flush();
  assert.equal(open().current().notes[0].content, 'private text');
});

test('import keeps its recovery copy until reset, and newer notes survive reset', (t) => {
  const { open, flush, initial, storage } = setup(t);
  const a = open();
  const b = open();
  a.store.editNote({ ...initial.notes[0], content: 'prior note' });
  a.store.replace(initial, 'import', () => {});
  flush();
  assert.match(storage.getItem('nook.rollback.v2'), /prior note/);
  a.store.replace(initial, 'reset', () => assert.fail('a newer edit invalidates reset undo'));
  b.store.editNote({ ...initial.notes[0], content: 'newer note' });
  flush();
  assert.equal(storage.getItem('nook.rollback.v2'), null);
  assert.equal(open().current().notes[0].content, 'newer note');
});
