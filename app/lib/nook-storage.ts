import { parseBackup, serializeBackup, type NookSnapshot, type NoteEntry } from './nook-state.ts';

export const STORAGE_KEY = 'nook.local.v2';
export const LEGACY_STORAGE_KEY = 'nook.local.v1';
const ROLLBACK_KEY = 'nook.rollback.v2';
const DRAFT_PREFIX = 'nook.pending-note.v2.';
type Update = (current: NookSnapshot) => NookSnapshot;
type Change = {
  order: string;
  apply: Update;
  draftsAtReset?: Set<string>;
  replacement?: {
    mode: 'reset' | 'import';
    committed: (previous: NookSnapshot) => void;
  };
};

function putNote(snapshot: NookSnapshot, note: NoteEntry): NookSnapshot {
  const existing = snapshot.notes.find((entry) => entry.dayKey === note.dayKey);
  return {
    ...snapshot,
    notes: existing
      ? snapshot.notes.map((entry) => entry === existing ? { ...entry, content: note.content, updatedAt: note.updatedAt } : entry)
      : [...snapshot.notes, note],
  };
}

function readNoteDrafts(draftsAtReset?: Set<string>): Change[] {
  return Object.keys(localStorage).filter((key) => key.startsWith(DRAFT_PREFIX)).sort().flatMap((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) return [];
    try {
      const note: NoteEntry = JSON.parse(raw);
      if (!note || typeof note.dayKey !== 'string' || typeof note.content !== 'string') {
        throw new Error('Invalid draft');
      }
      return [{ order: key, apply: (snapshot: NookSnapshot) => putNote(snapshot, note) }];
    } catch (error) {
      // A corrupt older draft must not prevent an explicit reset.
      if (!draftsAtReset?.has(key)) throw error;
      return [{ order: key, apply: (snapshot: NookSnapshot) => snapshot }];
    }
  });
}

// Web Locks require a secure context. IndexedDB also serializes read/write
// transactions on a store, including across tabs on a local HTTP origin.
function withWriteLock(commit: () => void): Promise<void> {
  if (navigator.locks) return navigator.locks.request(STORAGE_KEY, commit);
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('nook-storage-coordination', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('writes');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('writes', 'readwrite');
      transaction.objectStore('writes').get(0).onsuccess = commit;
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  });
}

/** localStorage remains the v2 source of truth. A lock serializes read/modify/write across tabs. */
export function createNookStore(
  initial: NookSnapshot,
  initialRaw: string | null,
  blocked: boolean,
  publish: (snapshot: NookSnapshot) => void,
  status: (value: 'saving' | 'saved' | 'error') => void,
) {
  let current = initial;
  let lastRaw = initialRaw;
  let lastCommitted = initial;
  let pending: Change[] = [];
  let scheduled = false;
  let disposed = false;
  let recovering = false;
  let lastOrder = 0;
  const writer = Math.random().toString(36).slice(2);
  // Show a recovered edit even if another tab still holds the write lock.
  if (!blocked) {
    try {
      for (const draft of readNoteDrafts()) current = draft.apply(current);
    } catch { status('error'); }
  }
  function orderKey() {
    // A reset or another edit must follow every draft already visible to it,
    // including edits made in the same millisecond by another tab.
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(DRAFT_PREFIX)) {
          const order = Number(key.slice(DRAFT_PREFIX.length).split('.')[0]);
          if (Number.isSafeInteger(order)) lastOrder = Math.max(lastOrder, order);
        }
      }
    } catch { /* The storage status reports unavailable storage during commit. */ }
    lastOrder = Math.max(Date.now(), lastOrder + 1);
    return DRAFT_PREFIX + String(lastOrder).padStart(16, '0') + '.' + writer;
  }

  function commit() {
    if (disposed || blocked) return;
    const raw = localStorage.getItem(STORAGE_KEY);
    let next = raw === lastRaw || recovering ? lastCommitted : raw ? parseBackup(raw) : initial;
    // A tab can close after the input event but before its lock is granted.
    // Recover its durable edits as part of the same serialized transaction.
    const reset = pending.findLast((change) => change.draftsAtReset);
    const drafts = readNoteDrafts(reset?.draftsAtReset);
    // A different tab may write after the click but before the lock is granted.
    // Its clock can still be in the same millisecond as an older edit.
    const changes = [...pending, ...drafts.map((draft) =>
      reset && draft.order < reset.order && !reset.draftsAtReset?.has(draft.order)
        ? { ...draft, order: reset.order + '.' + draft.order }
        : draft)];
    changes.sort((a, b) => a.order < b.order ? -1 : a.order > b.order ? 1 : 0);
    let undo: (() => void) | undefined;
    for (const change of changes) {
      const previous = next;
      next = change.apply(next);
      const replacement = change.replacement;
      if (replacement) {
        if (replacement.mode === 'import') {
          try { localStorage.setItem(ROLLBACK_KEY, serializeBackup(previous)); }
          catch { /* Import can still offer in-memory undo when storage is full. */ }
        }
        undo = () => replacement.committed(previous);
      } else if (next !== previous) {
        undo = undefined;
      }
    }
    const serialized = JSON.stringify(next);
    if (serialized !== raw) {
      serializeBackup(next, { pretty: false });
      localStorage.setItem(STORAGE_KEY, serialized);
    }
    // Remove only the exact versions read above, after the main write succeeds.
    for (const draft of drafts) localStorage.removeItem(draft.order);
    if (reset) {
      // Never persist a reset's undo snapshot. Remove old copies only once the
      // replacement is durable, under the same lock used by the other tabs.
      localStorage.removeItem(ROLLBACK_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      initial = next;
    }
    pending = [];
    recovering = false;
    lastRaw = serialized;
    lastCommitted = next;
    current = next;
    publish(next);
    status('saved');
    undo?.();
  }

  function sync() {
    if (scheduled || blocked || disposed) return;
    scheduled = true;
    const run = () => {
      try { commit(); } catch { status('error'); }
      finally { scheduled = false; }
    };
    void withWriteLock(run).catch(() => { scheduled = false; status('error'); });
  }

  function preview(next: NookSnapshot) {
    current = next;
    publish(current);
    if (!blocked) status('saving');
    sync();
  }

  return {
    sync,
    update(apply: Update) {
      pending.push({ apply, order: orderKey() });
      preview(apply(current));
    },
    replace(snapshot: NookSnapshot, mode: 'reset' | 'import', committed: (previous: NookSnapshot) => void) {
      recovering = blocked;
      blocked = false;
      let draftsAtReset: Set<string> | undefined;
      if (mode === 'reset') {
        try { draftsAtReset = new Set(Object.keys(localStorage).filter((key) => key.startsWith(DRAFT_PREFIX))); }
        catch { status('error'); return; }
      }
      pending.push({ order: orderKey(), apply: () => snapshot, draftsAtReset, replacement: { mode, committed } });
      preview(snapshot);
    },
    editNote(note: NoteEntry) {
      const apply: Update = (snapshot) => putNote(snapshot, note);
      const key = orderKey();
      let durable = false;
      try {
        if (!blocked) {
          localStorage.setItem(key, JSON.stringify(note));
          durable = true;
        }
      } catch {
        // A full store may still have room to replace the main snapshot.
      }
      // Durable drafts can be committed by any tab and must only be applied once.
      if (!durable) pending.push({ apply, order: key });
      preview(apply(current));
    },
    dispose() { disposed = true; },
  };
}
