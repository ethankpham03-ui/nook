export const LAST_WAKE_KEY = 'nook.nep.lastWake.v1';

type DayStorage = Pick<Storage, 'getItem' | 'setItem'>;

// Keep this cosmetic marker out of the user's plans, exports and data sync.
// Remember the encounter in memory as well if persistent storage is blocked.
export function createWakeTracker(storage: () => DayStorage) {
  let seen: string | undefined;
  function pending(day: string) {
    if (seen === day) return false;
    try {
      if (storage().getItem(LAST_WAKE_KEY) === day) {
        seen = day;
        return false;
      }
    } catch { /* Use the in-memory day. */ }
    return true;
  }

  function claim(day: string) {
    if (!pending(day)) return false;
    seen = day;
    try {
      storage().setItem(LAST_WAKE_KEY, day);
    } catch { /* The in-memory day still prevents a replay on navigation. */ }
    return true;
  }
  return { pending, claim };
}

export const wakeTracker = createWakeTracker(() => window.localStorage);
