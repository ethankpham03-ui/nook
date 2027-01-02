import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_SNAPSHOT,
  NOOK_BACKUP_FORMAT,
  NOOK_INPUT_LIMITS,
  NookStateError,
  addDays,
  appendNoteTemplate,
  completeFocusSession,
  createFocusTimer,
  currentHabitStreak,
  deriveEarlyFocusCompletionTiming,
  deriveFocusCompletionTiming,
  deriveDailyMetrics,
  deriveTaskHistorySuggestions,
  isDayKey,
  isFocusTimerComplete,
  meaningfulMarkdown,
  migrateV1Snapshot,
  normalizeTaskMinutesInput,
  noteArchiveDays,
  parseCapacityMinutes,
  parseBackup,
  parseV2Snapshot,
  planOverflow,
  remainingFocusSeconds,
  repeatTaskFromHistory,
  reviewFocusCapture,
  restoreFocusCapture,
  serializeBackup,
  toDayKey,
  toggleTaskCompletion,
  weekDayKeys,
  weekStartDayKey,
} from './nook-state.ts';
import type {
  FocusSession,
  FocusTimer,
  HabitLog,
  LegacyV1Snapshot,
  Task,
} from './nook-state.ts';

const NOW = new Date(2026, 7, 27, 12, 0, 0, 0);
const NOW_ISO = NOW.toISOString();
const TODAY = '2026-08-27';

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Ship a calm release',
    category: 'Work',
    minutes: 30,
    done: false,
    lane: 'support',
    dayKey: TODAY,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    completedAt: null,
    checklist: [],
    ...overrides,
  };
}

test('zero means an unset budget in metrics and replan, never move tasks automatically', () => {
  const current = DEFAULT_SNAPSHOT(NOW);
  current.dailyRecords[0].capacityMinutes = 0;
  current.tasks = [task()];
  assert.equal(deriveDailyMetrics(current, TODAY).planned.remainingCapacityMinutes, null);
  assert.deepEqual(planOverflow(current.tasks, 0).moves, []);
  assert.deepEqual(planOverflow(current.tasks, 30).moves, []);
});

test('replan previews optional tasks first and leaves anchors and completed tasks even if still over', () => {
  const tasks = [
    task({ id: 'main', minutes: 45, lane: 'anchor' }),
    task({ id: 'support', minutes: 25 }),
    task({ id: 'optional', minutes: 20, lane: 'optional' }),
    task({ id: 'done', minutes: 5, done: true, completedAt: NOW_ISO }),
  ];
  const plan = planOverflow(tasks, 60);
  assert.deepEqual(plan.moves.map((item) => item.id), ['optional', 'support']);
  assert.deepEqual([plan.excess, plan.minutes, plan.remaining], [35, 45, 50]);
  assert.deepEqual(planOverflow(tasks, 75).moves.map((item) => item.id), ['optional']);
  assert.equal(planOverflow(tasks, 10).remaining, 50);
  assert.deepEqual(planOverflow([tasks[0], tasks[3]], 10).moves, []);
  assert.equal(tasks[0].id, 'main');
});

test('template insertion keeps trailing whitespace, exposes the new heading and refuses partial writes', () => {
  const content = 'Draft  \n';
  const template = '## Morning\n';
  const result = appendNoteTemplate(content, template);
  assert.ok(result);
  assert.equal(result.next, 'Draft  \n\n## Morning\n');
  assert.equal(result.next.slice(result.start), template);
  assert.equal(appendNoteTemplate('', template)?.start, 0);
  assert.equal(appendNoteTemplate('x'.repeat(NOOK_INPUT_LIMITS.noteContent), template), null);
});

test('archive and Home share the written page criterion', () => {
  assert.equal(meaningfulMarkdown('# Today  '), '');
  assert.equal(meaningfulMarkdown('  ***  \n ## '), '');
  assert.equal(meaningfulMarkdown('## Ghi nhớ\n\n- Một dòng'), 'Ghi nhớ Một dòng');
});

test('DEFAULT_SNAPSHOT creates an honest, deterministic v2 starting point', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);

  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(snapshot.tasks.length, 0);
  assert.deepEqual(snapshot.habits, []);
  assert.equal(snapshot.habitLogs.length, 0);
  assert.equal(snapshot.notes[0]?.dayKey, TODAY);
  assert.equal(snapshot.notes[0]?.content, '');
  assert.equal(snapshot.dailyRecords[0]?.dayKey, TODAY);
  assert.equal(snapshot.dailyRecords[0]?.openedAt, null);
  assert.equal(snapshot.dailyRecords[0]?.capacityMinutes, 240);
  assert.equal(snapshot.focusTimer.running, false);
  assert.equal(snapshot.focusTimer.remainingSeconds, 25 * 60);
  assert.deepEqual(snapshot.settings, {
    dark: false,
    language: 'en',
    onboardingCompleted: false,
  });
  assert.equal(snapshot.legacyWeekMinutes, null);
});

test('task minute input preserves valid estimates and falls back to five minutes', () => {
  assert.equal(normalizeTaskMinutesInput('25'), 25);
  assert.equal(normalizeTaskMinutesInput(720), 720);
  assert.equal(normalizeTaskMinutesInput(''), 5);
  assert.equal(normalizeTaskMinutesInput('   '), 5);
  assert.equal(normalizeTaskMinutesInput(0), 5);
  assert.equal(normalizeTaskMinutesInput(12), 5);
  assert.equal(normalizeTaskMinutesInput(725), 5);
  assert.equal(normalizeTaskMinutesInput(Number.NaN), 5);
});

test('task history keeps the newest local template and marks one already placed today', () => {
  const suggestions = deriveTaskHistorySuggestions([
    task({
      id: 'older-review',
      title: 'Review the brief',
      category: 'Work',
      minutes: 25,
      lane: 'support',
      dayKey: '2026-08-24',
      updatedAt: '2026-08-24T08:00:00.000Z',
    }),
    task({
      id: 'latest-review',
      title: '  REVIEW   THE BRIEF ',
      category: 'work',
      minutes: 45,
      lane: 'optional',
      dayKey: '2026-08-26',
      updatedAt: '2026-08-26T09:00:00.000Z',
    }),
    task({
      id: 'past-anchor',
      title: 'Write release notes',
      category: '',
      minutes: 30,
      lane: 'anchor',
      dayKey: '2026-08-25',
    }),
    task({
      id: 'today-review',
      title: 'Review the brief',
      category: 'WORK',
      minutes: 15,
      lane: 'support',
      done: true,
      completedAt: NOW_ISO,
    }),
    task({
      id: 'future-task',
      title: 'Future task',
      dayKey: '2026-08-28',
    }),
  ], TODAY);

  assert.deepEqual(suggestions, [
    {
      sourceTaskId: 'latest-review',
      title: 'REVIEW THE BRIEF',
      category: 'work',
      minutes: 45,
      lane: 'optional',
      lastUsedDayKey: '2026-08-26',
      alreadyPlaced: true,
      placedLane: 'support',
    },
    {
      sourceTaskId: 'past-anchor',
      title: 'Write release notes',
      category: '',
      minutes: 30,
      lane: 'anchor',
      lastUsedDayKey: '2026-08-25',
      alreadyPlaced: false,
      placedLane: null,
    },
  ]);
});

test('repeating task history creates one fresh instance and preserves the active Anchor invariant', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  snapshot.tasks = [
    task({
      id: 'past-anchor',
      title: 'Plan tomorrow',
      category: 'Planning',
      minutes: 45,
      lane: 'anchor',
      dayKey: '2026-08-26',
      done: true,
      completedAt: '2026-08-26T09:00:00.000Z',
      checklist: [{
        id: 'old-check',
        title: 'Open calendar',
        done: true,
        createdAt: '2026-08-26T08:00:00.000Z',
        updatedAt: '2026-08-26T09:00:00.000Z',
        completedAt: '2026-08-26T09:00:00.000Z',
      }],
    }),
    task({ id: 'current-anchor', title: 'Ship release', lane: 'anchor' }),
  ];
  const original = structuredClone(snapshot);

  const repeated = repeatTaskFromHistory(snapshot, 'past-anchor', TODAY, 'repeated-anchor', NOW);

  assert.equal(repeated.status, 'added');
  assert.equal(repeated.replacedAnchor, true);
  assert.equal(repeated.taskId, 'repeated-anchor');
  assert.deepEqual(snapshot, original, 'repeating must not mutate dated history');
  assert.deepEqual(repeated.snapshot.tasks[0], {
    id: 'repeated-anchor',
    title: 'Plan tomorrow',
    category: 'Planning',
    minutes: 45,
    done: false,
    lane: 'anchor',
    dayKey: TODAY,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    completedAt: null,
    checklist: [],
  });
  assert.equal(
    repeated.snapshot.tasks.find((item) => item.id === 'current-anchor')?.lane,
    'support',
  );
  assert.equal(
    repeated.snapshot.tasks.filter((item) => item.dayKey === TODAY && item.lane === 'anchor' && !item.done).length,
    1,
  );

  const duplicate = repeatTaskFromHistory(
    repeated.snapshot,
    'past-anchor',
    TODAY,
    'second-repeat',
    NOW,
  );
  assert.equal(duplicate.status, 'already-placed');
  assert.equal(duplicate.snapshot, repeated.snapshot);
  assert.equal(duplicate.snapshot.tasks.some((item) => item.id === 'second-repeat'), false);
});

test('reopening an Anchor keeps the current Anchor and preserves other days', () => {
  const old = task({ id: 'old', lane: 'anchor', done: true, completedAt: NOW_ISO });
  const active = task({ id: 'active', lane: 'anchor' });
  const yesterday = task({ id: 'yesterday', lane: 'anchor', dayKey: addDays(TODAY, -1) });
  const tasks = toggleTaskCompletion([old, active, yesterday], old.id, NOW_ISO);
  assert.deepEqual(tasks[0], { ...old, lane: 'support', done: false, completedAt: null });
  assert.equal(tasks[1], active);
  assert.equal(tasks[2], yesterday);
  assert.equal(toggleTaskCompletion([old, yesterday], old.id, NOW_ISO)[0].lane, 'anchor');
});

test('older backups with duplicate active Anchors keep every task and one Anchor per day', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  snapshot.tasks = [
    task({ id: 'latest', lane: 'anchor' }), task({ id: 'earlier', lane: 'anchor' }),
    task({ id: 'finished', lane: 'anchor', done: true, completedAt: NOW_ISO }),
    task({ id: 'yesterday', lane: 'anchor', dayKey: addDays(TODAY, -1) }),
  ];
  assert.deepEqual(parseBackup(snapshot).tasks.map((item) => item.lane), ['anchor', 'support', 'anchor', 'anchor']);
});

test('repeated Unicode titles and categories stay exportable at the input limits', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  const source = task({
    title: 'x'.repeat(999) + 'ﬃ', category: 'x'.repeat(99) + 'ﬃ', dayKey: addDays(TODAY, -1),
  });
  snapshot.tasks = [source];
  const result = repeatTaskFromHistory(snapshot, source.id, TODAY, 'new', NOW);
  const restored = parseBackup(serializeBackup(result.snapshot));
  assert.equal(restored.tasks[0].category, source.category);
  assert.equal(restored.tasks[0].title, source.title);
  assert.equal(deriveTaskHistorySuggestions(restored.tasks, TODAY)[0].alreadyPlaced, true);
});

test('legacy v2 snapshots default to English without replaying onboarding', () => {
  const legacyV2 = structuredClone(DEFAULT_SNAPSHOT(NOW)) as unknown as {
    settings: Record<string, unknown>;
  };
  delete legacyV2.settings.language;
  delete legacyV2.settings.onboardingCompleted;

  const parsed = parseV2Snapshot(legacyV2);

  assert.equal(parsed.settings.language, 'en');
  assert.equal(parsed.settings.onboardingCompleted, true);
});

test('Vietnamese language and onboarding state survive a backup round-trip', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  snapshot.settings.language = 'vi';
  snapshot.settings.onboardingCompleted = true;

  const payload = serializeBackup(snapshot, { exportedAt: NOW, pretty: false });
  const restored = parseBackup(payload);

  assert.equal(restored.settings.language, 'vi');
  assert.equal(restored.settings.onboardingCompleted, true);
});

test('parser rejects invalid provided language and onboarding values', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW) as unknown as {
    settings: Record<string, unknown>;
  };
  snapshot.settings.language = 'fr';

  assert.throws(
    () => parseV2Snapshot(snapshot),
    (error: unknown) => error instanceof NookStateError && error.code === 'invalid-backup',
  );

  snapshot.settings.language = 'en';
  snapshot.settings.onboardingCompleted = 'yes';
  assert.throws(
    () => parseV2Snapshot(snapshot),
    (error: unknown) => error instanceof NookStateError && error.code === 'invalid-backup',
  );
});

test('day and Monday-based week helpers use local calendar arithmetic', () => {
  assert.equal(toDayKey(NOW), TODAY);
  assert.equal(isDayKey('2024-02-29'), true);
  assert.equal(isDayKey('2023-02-29'), false);
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2024-02-29', 1), '2024-03-01');
  assert.equal(weekStartDayKey(TODAY), '2026-08-24');
  assert.deepEqual(weekDayKeys(TODAY), [
    '2026-08-24',
    '2026-08-25',
    '2026-08-26',
    '2026-08-27',
    '2026-08-28',
    '2026-08-29',
    '2026-08-30',
  ]);
});

test('habit streak keeps the open current day, stops at gaps, and caps at seven', () => {
  const habitLog = (dayKey: string, value = 1): HabitLog => ({
    id: `habit-1:${dayKey}`,
    habitId: 'habit-1',
    dayKey,
    value,
    completedAt: value > 0 ? NOW_ISO : null,
    note: '',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  });
  const eightCheckedDays = Array.from({ length: 8 }, (_, index) => habitLog(addDays(TODAY, -index)));

  assert.equal(currentHabitStreak('habit-1', eightCheckedDays, TODAY), 7);
  assert.equal(currentHabitStreak('habit-1', [
    habitLog(TODAY, 0),
    habitLog(addDays(TODAY, -1)),
    habitLog(addDays(TODAY, -2)),
  ], TODAY), 2);
  assert.equal(currentHabitStreak('habit-1', [
    habitLog(TODAY),
    habitLog(addDays(TODAY, -2)),
  ], TODAY), 1);
  assert.equal(currentHabitStreak('another-habit', eightCheckedDays, TODAY), 0);
});

test('running focus timer derives remaining time from endsAt rather than interval ticks', () => {
  const timer: FocusTimer = {
    ...createFocusTimer(25),
    running: true,
    startedAt: '2026-08-27T10:00:00.000Z',
    endsAt: '2026-08-27T10:25:00.000Z',
  };

  assert.equal(remainingFocusSeconds(timer, '2026-08-27T10:10:00.000Z'), 900);
  assert.equal(remainingFocusSeconds(timer, '2026-08-27T10:24:59.250Z'), 1);
  assert.equal(isFocusTimerComplete(timer, '2026-08-27T10:25:00.000Z'), true);
  assert.equal(isFocusTimerComplete(timer, '2026-08-27T10:30:00.000Z'), true);
});

test('delayed focus completion uses the scheduled end instead of background wake time', () => {
  const timer: FocusTimer = {
    ...createFocusTimer(25),
    running: true,
    startedAt: '2026-08-27T10:00:00.000Z',
    endsAt: '2026-08-27T10:25:00.000Z',
  };

  assert.deepEqual(deriveFocusCompletionTiming(timer), {
    actualMinutes: 25,
    dayKey: toDayKey('2026-08-27T10:25:00.000Z'),
    endedAt: '2026-08-27T10:25:00.000Z',
    startedAt: '2026-08-27T10:00:00.000Z',
  });
});

test('finishing focus early records only focused time and excludes a paused interval', () => {
  const running: FocusTimer = {
    ...createFocusTimer(25),
    running: true,
    remainingSeconds: 900,
    startedAt: '2026-08-27T10:00:00.000Z',
    endsAt: '2026-08-27T10:25:00.000Z',
  };
  assert.deepEqual(deriveEarlyFocusCompletionTiming(running, '2026-08-27T10:10:00.000Z'), {
    actualMinutes: 10,
    dayKey: '2026-08-27',
    endedAt: '2026-08-27T10:10:00.000Z',
    startedAt: '2026-08-27T10:00:00.000Z',
  });

  const paused: FocusTimer = {
    ...createFocusTimer(25),
    remainingSeconds: 1_200,
    startedAt: '2026-08-27T10:00:00.000Z',
    pausedAt: '2026-08-27T10:05:00.000Z',
  };
  assert.deepEqual(deriveEarlyFocusCompletionTiming(paused, '2026-08-27T12:00:00.000Z'), {
    actualMinutes: 5,
    dayKey: '2026-08-27',
    endedAt: '2026-08-27T10:05:00.000Z',
    startedAt: '2026-08-27T10:00:00.000Z',
  });
});

test('natural and early completion preserve private captures across backup until each is reviewed', () => {
  const current = DEFAULT_SNAPSHOT(NOW);
  const timer = {
    ...createFocusTimer(25),
    running: true,
    startedAt: new Date(NOW.getTime() - 600_000).toISOString(),
    endsAt: new Date(NOW.getTime() + 900_000).toISOString(),
    distractions: ['Đọc lại bản thảo', 'Pha trà'],
  };
  const dayKey = toDayKey(NOW);
  const note = { id: 'existing', dayKey, content: '# Draft', createdAt: NOW_ISO, updatedAt: NOW_ISO };
  for (const timing of [deriveFocusCompletionTiming(timer), deriveEarlyFocusCompletionTiming(timer, NOW)]) {
    const completed = completeFocusSession({ ...current, focusTimer: timer, notes: [note] }, 'session', timing);
    const reloaded = parseBackup(serializeBackup(completed), { now: NOW });
    assert.deepEqual(reloaded.focusTimer.distractions, []);
    assert.equal(reloaded.focusSessions[0].actualMinutes, timing.actualMinutes);
    assert.deepEqual(reloaded.focusSessions[0].pendingCaptures, timer.distractions);
    assert.deepEqual(reloaded.notes, [note]);
    const discarded = reviewFocusCapture(reloaded, 'session', 0, 'Đọc lại bản thảo', 'discard', NOW_ISO);
    const restored = restoreFocusCapture(discarded, reloaded.focusSessions[0], 0);
    assert.deepEqual(restored, reloaded);
    assert.equal(restoreFocusCapture(restored, reloaded.focusSessions[0], 0), restored);
    const changed = reviewFocusCapture(discarded, 'session', 0, 'Pha trà', 'move', NOW_ISO);
    assert.equal(restoreFocusCapture(changed, reloaded.focusSessions[0], 0), changed);
    const moved = reviewFocusCapture(reloaded, 'session', 0, 'Đọc lại bản thảo', 'move', NOW_ISO);
    assert.equal(moved.notes[0].content, '# Draft\n\nĐọc lại bản thảo');
    assert.deepEqual(moved.focusSessions[0].pendingCaptures, ['Pha trà']);
    assert.equal(reviewFocusCapture(moved, 'session', 0, 'Đọc lại bản thảo', 'move', NOW_ISO), moved);
    const done = reviewFocusCapture(moved, 'session', 0, 'Pha trà', 'discard', NOW_ISO);
    assert.equal(done.focusSessions[0].distractions, 2);
    assert.equal(done.focusSessions[0].pendingCaptures, undefined);
    assert.deepEqual(done.notes, moved.notes);
    assert.deepEqual(parseBackup(serializeBackup(done), { now: NOW }), done);
  }
});

test('daily capacity accepts individual minutes and reserves zero for an unset budget', () => {
  for (const minutes of [0, 1, 15, 73, 1439, 1440]) {
    assert.equal(parseCapacityMinutes(String(minutes)), minutes);
  }
  for (const raw of ['', ' ', '1e2', '-1', '1.5', '1441', 'minutes']) {
    assert.equal(parseCapacityMinutes(raw), null);
  }
});

test('the note archive groups normal notes and closing reflections without synthesizing saved notes', () => {
  const initial = DEFAULT_SNAPSHOT(NOW);
  const yesterday = addDays(TODAY, -1);
  const days = noteArchiveDays([{ ...initial.notes[0], content: 'Plan' }], [
    { ...initial.dailyRecords[0], closingNote: 'Finished' },
    { ...initial.dailyRecords[0], dayKey: yesterday, closingNote: '  Blue book  ' },
    { ...initial.dailyRecords[0], dayKey: addDays(TODAY, -2), closingNote: '  ' },
  ]);
  assert.deepEqual(days, [
    { dayKey: TODAY, content: 'Plan', reflection: 'Finished' },
    { dayKey: yesterday, content: '', reflection: 'Blue book' },
  ]);
  assert.equal(initial.notes.length, 1);
});

test('captures use the session date, reject invalid backups and stay pending when a note is full', () => {
  const current = DEFAULT_SNAPSHOT(NOW);
  const dayKey = addDays(toDayKey(NOW), -1);
  const timing = { dayKey, startedAt: NOW_ISO, endedAt: NOW_ISO, actualMinutes: 0 };
  current.focusTimer.distractions = ['Idea'];
  const completed = completeFocusSession(current, 'session', timing);
  const moved = reviewFocusCapture(completed, 'session', 0, 'Idea', 'move', NOW_ISO);
  const previousDay = moved.notes.find((note) => note.dayKey === dayKey);
  assert.ok(previousDay);
  assert.equal(previousDay.content, 'Idea');
  assert.deepEqual(moved.notes[0], current.notes[0]);
  const full = { ...completed, notes: [{ ...previousDay, content: 'x'.repeat(NOOK_INPUT_LIMITS.noteContent) }] };
  assert.equal(reviewFocusCapture(full, 'session', 0, 'Idea', 'move', NOW_ISO), full);
  for (const pendingCaptures of [['Idea', 'extra'], [''], [null], ['x'.repeat(NOOK_INPUT_LIMITS.distraction + 1)]]) {
    assert.throws(() => parseV2Snapshot({
      ...completed,
      focusSessions: [{ ...completed.focusSessions[0], pendingCaptures }],
    }), NookStateError);
  }
});

test('daily metrics derive planned capacity, completed focus, and habit completion', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  snapshot.tasks = [
    task({ id: 'anchor', lane: 'anchor', minutes: 50, done: true, completedAt: NOW_ISO }),
    task({ id: 'support', lane: 'support', minutes: 30 }),
    task({ id: 'optional', lane: 'optional', minutes: 20 }),
  ];
  snapshot.habits = ['Read', 'Move', 'Journal'].map((label, index) => ({
    id: `habit-${index + 1}`,
    label,
    mark: label[0],
    minimum: 'One small version',
    cadence: 'Daily',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    archivedAt: null,
    legacyCount: null,
    legacyCheckedToday: null,
  }));
  snapshot.dailyRecords[0] = {
    ...snapshot.dailyRecords[0],
    capacityMinutes: 120,
  };
  const sessions: FocusSession[] = [
    {
      id: 'session-1',
      taskId: 'anchor',
      dayKey: TODAY,
      status: 'completed',
      plannedMinutes: 25,
      actualMinutes: 25,
      intention: 'Ship the release',
      distractions: 0,
      sessionNote: '',
      startedAt: '2026-08-27T08:00:00.000Z',
      endedAt: '2026-08-27T08:25:00.000Z',
    },
    {
      id: 'session-2',
      taskId: 'support',
      dayKey: TODAY,
      status: 'interrupted',
      plannedMinutes: 25,
      actualMinutes: 10,
      intention: 'Review the release',
      distractions: 1,
      sessionNote: 'Stopped intentionally.',
      startedAt: '2026-08-27T09:00:00.000Z',
      endedAt: '2026-08-27T09:10:00.000Z',
    },
  ];
  snapshot.focusSessions = sessions;
  const log: HabitLog = {
    id: 'habit-1:2026-08-27',
    habitId: 'habit-1',
    dayKey: TODAY,
    value: 1,
    completedAt: NOW_ISO,
    note: '',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  };
  snapshot.habitLogs = [log];

  const metrics = deriveDailyMetrics(snapshot, TODAY);
  assert.deepEqual(metrics.planned, {
    totalTasks: 3,
    completedTasks: 1,
    openTasks: 2,
    anchorTasks: 1,
    supportTasks: 1,
    optionalTasks: 1,
    plannedMinutes: 100,
    completedMinutes: 50,
    capacityMinutes: 120,
    remainingCapacityMinutes: 20,
  });
  assert.deepEqual(metrics.focus, {
    totalSessions: 2,
    completedSessions: 1,
    interruptedSessions: 1,
    focusedSeconds: 2_100,
    focusedMinutes: 35,
    plannedMinutes: 50,
  });
  assert.equal(metrics.habits.totalHabits, 3);
  assert.equal(metrics.habits.completedHabits, 1);
  assert.equal(metrics.habits.completionRate, 1 / 3);
  assert.deepEqual(metrics.habits.completedHabitIds, ['habit-1']);
});

test('backup envelope serializes and parses a validated v2 snapshot', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  snapshot.tasks = [task()];
  snapshot.selectedTaskId = 'task-1';

  const payload = serializeBackup(snapshot, { exportedAt: NOW, pretty: false });
  const envelope = JSON.parse(payload) as Record<string, unknown>;
  assert.equal(envelope.format, NOOK_BACKUP_FORMAT);
  assert.equal(envelope.schemaVersion, 2);

  const restored = parseBackup(payload);
  assert.deepEqual(restored, parseV2Snapshot(snapshot));
  assert.notEqual(restored, snapshot);
});

test('v1 migration preserves current values without inventing dated history', () => {
  const legacy: LegacyV1Snapshot = {
    version: 1,
    exportedAt: '2026-08-26T22:00:00.000Z',
    tasks: [
      { id: 'old-task', title: 'Existing task', category: 'Work', minutes: 25, done: true },
    ],
    habits: [
      { id: 'old-habit', label: 'Read', mark: 'R', count: 6, checkedToday: true },
    ],
    note: '## Existing note\nKept intact.',
    selectedTaskId: 'old-task',
    timerPreset: 25,
    timerSeconds: 600,
    weekMinutes: [10, 20, 30, 40, 50, 60, 70],
    dark: true,
  };
  const original = JSON.stringify(legacy);

  const migrated = migrateV1Snapshot(legacy, { now: NOW });

  assert.equal(JSON.stringify(legacy), original, 'migration must not mutate its input');
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.tasks[0]?.lane, 'support');
  assert.equal(migrated.tasks[0]?.dayKey, TODAY);
  assert.equal(migrated.tasks[0]?.createdAt, null);
  assert.equal(migrated.tasks[0]?.completedAt, null);
  assert.equal(migrated.notes[0]?.content, legacy.note);
  assert.equal(migrated.habits[0]?.legacyCount, 6);
  assert.equal(migrated.habits[0]?.legacyCheckedToday, true);
  assert.deepEqual(migrated.habitLogs, []);
  assert.deepEqual(migrated.focusSessions, []);
  assert.deepEqual(migrated.legacyWeekMinutes, legacy.weekMinutes);
  assert.equal(migrated.focusTimer.running, false);
  assert.equal(migrated.focusTimer.remainingSeconds, 600);
  assert.equal(migrated.focusTimer.taskId, 'old-task');
  assert.equal(migrated.selectedTaskId, 'old-task');
  assert.equal(migrated.settings.dark, true);
  assert.equal(migrated.settings.language, 'en');
  assert.equal(migrated.settings.onboardingCompleted, true);
});

test('parseBackup recognizes the current nook.local.v1 shape without a version field', () => {
  const migrated = parseBackup({
    tasks: [],
    habits: [],
    note: '## Today\n',
    selectedTaskId: '',
    timerPreset: 50,
    timerSeconds: 3_000,
    weekMinutes: [0, 0, 0, 0, 0, 0, 0],
    dark: false,
  }, { now: NOW });

  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.focusTimer.presetMinutes, 50);
  assert.equal(migrated.focusTimer.running, false);
  assert.equal(migrated.selectedTaskId, null);
  assert.deepEqual(migrated.legacyWeekMinutes, [0, 0, 0, 0, 0, 0, 0]);
});

test('parser fails closed for malformed JSON, unknown versions, and invalid v2 invariants', () => {
  assert.throws(
    () => parseBackup('{not json'),
    (error: unknown) => error instanceof NookStateError && error.code === 'invalid-json',
  );
  assert.throws(
    () => parseBackup({ version: 99, tasks: [], habits: [], note: '' }),
    (error: unknown) => error instanceof NookStateError && error.code === 'unsupported-version',
  );

  const badDay = DEFAULT_SNAPSHOT(NOW);
  badDay.notes[0] = { ...badDay.notes[0], dayKey: '2026-02-30' };
  assert.throws(
    () => parseV2Snapshot(badDay),
    (error: unknown) => error instanceof NookStateError && error.code === 'invalid-backup',
  );

  const badTimer = DEFAULT_SNAPSHOT(NOW);
  badTimer.focusTimer = {
    ...badTimer.focusTimer,
    running: true,
    startedAt: NOW_ISO,
    endsAt: null,
  };
  assert.throws(
    () => parseV2Snapshot(badTimer),
    (error: unknown) => error instanceof NookStateError && error.code === 'invalid-backup',
  );
});

test('parser rejects duplicate per-day records that would double-count metrics', () => {
  const snapshot = DEFAULT_SNAPSHOT(NOW);
  snapshot.habitLogs = [
    {
      id: 'log-1',
      habitId: 'habit-1',
      dayKey: TODAY,
      value: 1,
      completedAt: NOW_ISO,
      note: '',
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
    {
      id: 'log-2',
      habitId: 'habit-1',
      dayKey: TODAY,
      value: 0,
      completedAt: null,
      note: '',
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    },
  ];

  assert.throws(
    () => parseV2Snapshot(snapshot),
    (error: unknown) => error instanceof NookStateError && error.code === 'invalid-backup',
  );
});
