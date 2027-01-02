'use client';

import { ArrowCounterClockwise } from '@phosphor-icons/react/ArrowCounterClockwise';
import { ArrowsOut } from '@phosphor-icons/react/ArrowsOut';
import { CalendarBlank } from '@phosphor-icons/react/CalendarBlank';
import { Check } from '@phosphor-icons/react/Check';
import { CheckSquareOffset } from '@phosphor-icons/react/CheckSquareOffset';
import { GearSix } from '@phosphor-icons/react/GearSix';
import { NotePencil } from '@phosphor-icons/react/NotePencil';
import { Pause } from '@phosphor-icons/react/Pause';
import { Timer } from '@phosphor-icons/react/Timer';
import { Plus } from '@phosphor-icons/react/Plus';
import { Sparkle } from '@phosphor-icons/react/Sparkle';
import { X } from '@phosphor-icons/react/X';
import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackupDialog,
  CloseDayDialog,
  MorningPlanDialog,
  NookDock,
  NookHeader,
  type CloseDayValues,
  type MorningPlanValues,
} from './components/NookChrome';
import {
  FocusView,
  focusProfiles,
  HabitsView,
  RoutineDesigner,
  HomeView,
  NotesView,
  PremiumPreview,
  TodayView,
  TaskCaptureDialog,
  type NewHabitInput,
  type NewTaskInput,
  type NoteTemplateId,
} from './components/NookViews';
import { NOOK_LAUNCH_TIMING, NookLaunch } from './components/NookLaunch';
import { NookOnboarding } from './components/NookOnboarding';
import { FocusRoom, type FocusRoomOrigin } from './components/NookFocusRoom';
import { FocusCaptures, type CaptureDraft } from './components/FocusCaptures';
import { NepMascot } from './components/NepMascot';
import { syncNookAppChrome, syncStandaloneViewport } from './lib/display-mode';
import { dismissFocusNotification, showFocusNotification, type FocusNotificationResult } from './lib/focus-notifications';
import { getNookCopy, NookI18nProvider, useNookI18n } from './lib/i18n';
import { actionIcon, inlineIcon } from './lib/ui-icons';
import { createNookStore, LEGACY_STORAGE_KEY, STORAGE_KEY } from './lib/nook-storage';
import {
  DEFAULT_SNAPSHOT,
  NOOK_INPUT_LIMITS,
  addDays,
  appendNoteTemplate,
  meaningfulMarkdown,
  planOverflow,
  completeFocusSession,
  createDailyRecord,
  createFocusTimer,
  deriveEarlyFocusCompletionTiming,
  deriveFocusCompletionTiming,
  isDayKey,
  normalizeTaskMinutesInput,
  parseBackup,
  remainingFocusSeconds,
  repeatTaskFromHistory,
  reviewFocusCapture,
  restoreFocusCapture,
  serializeBackup,
  toDayKey,
  toggleTaskCompletion,
  type DailyRecord,
  type EnergyLevel,
  type Habit,
  type Language,
  type NookSnapshot,
  type Tab,
  type TaskLane,
} from './lib/nook-state';


const TAB_META: ReadonlyArray<{ id: Tab; accent: string; wash: string }> = [
  { id: 'today', accent: '#dfff64', wash: '#eef8bd' },
  { id: 'habits', accent: '#d8c1ff', wash: '#eee5fb' },
  { id: 'home', accent: '#fff1a8', wash: '#f7efd0' },
  { id: 'focus', accent: '#8be3e0', wash: '#d8f4f2' },
  { id: 'notes', accent: '#ffc6a3', wash: '#f7e3d6' },
];

const QUICK_ACTIONS = [
  { id: 'morning', icon: CalendarBlank, group: 'plan' },
  { id: 'today', icon: CheckSquareOffset, group: null },
  { id: 'add', icon: Plus, group: null },
  { id: 'focus', icon: Timer, group: 'work' },
  { id: 'close', icon: Check, group: 'end' },
  { id: 'backup', icon: GearSix, group: 'data' },
] as const;

function formatTimer(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

type QuickActionId = (typeof QUICK_ACTIONS)[number]['id'];

type SaveStatus = 'loading' | 'saving' | 'saved' | 'error';
type ActivationStep = 'idle' | 'morning' | 'anchor' | 'home';

type UndoState = {
  label: string;
  restore: (current: NookSnapshot) => NookSnapshot;
  replacement?: NookSnapshot;
};

type ModalFrameProps = {
  children: ReactNode;
  descriptionId?: string;
  labelId: string;
  onClose: () => void;
};

function uid(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function boundedText(value: string, maximum: number) {
  return value.slice(0, maximum);
}

function upsertDailyRecord(
  snapshot: NookSnapshot,
  dayKey: string,
  patch: Partial<DailyRecord>,
  updatedAt: string,
): NookSnapshot {
  const existing = snapshot.dailyRecords.find((record) => record.dayKey === dayKey)
    ?? createDailyRecord(dayKey, updatedAt);
  const nextRecord = { ...existing, ...patch, dayKey, updatedAt };
  const hasRecord = snapshot.dailyRecords.some((record) => record.dayKey === dayKey);
  return {
    ...snapshot,
    dailyRecords: hasRecord
      ? snapshot.dailyRecords.map((record) => (record.dayKey === dayKey ? nextRecord : record))
      : [...snapshot.dailyRecords, nextRecord],
  };
}

function ensureCurrentDay(snapshot: NookSnapshot, dayKey: string, nowIso: string): NookSnapshot {
  let next = snapshot;
  if (!next.dailyRecords.some((record) => record.dayKey === dayKey)) {
    next = {
      ...next,
      dailyRecords: [...next.dailyRecords, createDailyRecord(dayKey, nowIso)],
    };
  }
  if (!next.notes.some((note) => note.dayKey === dayKey)) {
    next = {
      ...next,
      notes: [
        ...next.notes,
        {
          id: `note-${dayKey}`,
          dayKey,
          content: '',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ],
    };
  }
  return next;
}

function BackupComparison({ current, incoming }: { current: NookSnapshot; incoming: NookSnapshot }) {
  const { copy, formatNumber } = useNookI18n();
  const labels = copy.dialogs.backup;
  function counts(snapshot: NookSnapshot) {
    return [snapshot.tasks.length, snapshot.habits.length, snapshot.focusSessions.length,
      snapshot.notes.filter((note) => meaningfulMarkdown(note.content)).length];
  }
  const before = counts(current);
  const after = counts(incoming);
  return (
    <table className="nook-comparison">
      <thead><tr><td /><th scope="col">{labels.current}</th><th scope="col">{labels.incoming}</th></tr></thead>
      <tbody>
        {[labels.tasks, labels.habits, labels.sessions, labels.pages].map((label, index) => (
          <tr key={label}>
            <th scope="row">{label}</th><td>{formatNumber(before[index])}</td><td>{formatNumber(after[index])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ModalFrame({ children, descriptionId, labelId, onClose }: ModalFrameProps) {
  const { copy } = useNookI18n();
  const frameRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFrame = window.requestAnimationFrame(() => {
      (frameRef.current?.querySelector<HTMLElement>('[data-safe]') ?? closeRef.current)?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !frameRef.current) return;
      const focusable = Array.from(frameRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hidden);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, []);

  return (
    <div className="v2-dialog-backdrop" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={frameRef}
        className="v2-dialog v2-dialog--compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        tabIndex={-1}
      >
        <button
          ref={closeRef}
          className="v2-dialog-close"
          type="button"
          onClick={onClose}
          aria-label={copy.common.actions.closeDialog}
        >
          <X {...actionIcon} />
        </button>
        {children}
      </div>
    </div>
  );
}

export default function NookPage() {
  const [snapshot, showSnapshot] = useState<NookSnapshot | null>(null);
  const storeRef = useRef<ReturnType<typeof createNookStore> | null>(null);
  const setSnapshot = useCallback((apply: (current: NookSnapshot) => NookSnapshot) => {
    storeRef.current?.update(apply);
  }, []);
  const [todayKey, setTodayKey] = useState('');
  const [selectedNoteDay, setSelectedNoteDay] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [nowMs, setNowMs] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const [readBlocked, setReadBlocked] = useState(false);
  const [switchTaskId, setSwitchTaskId] = useState<string | null>(null);
  const switchTask = snapshot?.tasks.find((task) => task.id === switchTaskId);
  const [toast, setToast] = useState<{ message: string; focusSessionId?: string; undo?: UndoState | null } | null>(null);
  const undoState = toast?.undo;
  const [holdUndo, setHoldUndo] = useState(false);
  const [taskDialogRequested, setTaskDialogRequested] = useState(false);
  const quickOrigin = useRef<HTMLElement | null>(null);
  const [lastSessionId, setLastSessionId] = useState<string | null>(null);
  // Unsaved text belongs to this page, never to the persisted timer or backup.
  const [captureDrafts, setCaptureDrafts] = useState<CaptureDraft[]>([]);
  const [morningPlanOpen, setMorningPlanOpen] = useState(false);
  const [closingDayKey, setClosingDayKey] = useState<string | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [focusRoom, setFocusRoom] = useState<{
    origin: FocusRoomOrigin | null;
    sessionCount: number;
  } | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ snapshot: NookSnapshot; fileName: string } | null>(null);
  const [activationStep, setActivationStep] = useState<ActivationStep>('idle');
  const [tabDirection, setTabDirection] = useState<'backward' | 'forward' | 'neutral'>('neutral');
  const [launchPhase, setLaunchPhase] = useState<'active' | 'leaving'>('active');
  const [launchVisible, setLaunchVisible] = useState(true);
  const launchStartedAtRef = useRef<number | null>(null);
  const [replayingGuide, setReplayingGuide] = useState(false);
  const onboardingOpen = Boolean(
    hydrated && snapshot && (!snapshot.settings.onboardingCompleted || replayingGuide) && !launchVisible,
  );
  const dialogOpen = morningPlanOpen || closingDayKey !== null || backupOpen || quickOpen || taskDialogRequested
    || resetConfirmOpen || pendingImport !== null || onboardingOpen || Boolean(switchTask);
  const backgroundBlocked = dialogOpen || launchVisible || focusRoom !== null;
  const scrollRef = useRef<HTMLElement>(null);
  const completedTimerRef = useRef<string | null>(null);
  const focusCompletionInFlightRef = useRef(false);
  const [notificationState, setNotificationState] = useState<FocusNotificationResult | null>(null);
  const language = snapshot?.settings.language ?? 'en';
  const copy = getNookCopy(language);

  const notify = useCallback((message: string, undo: UndoState | null = null, focusSessionId?: string) => {
    setToast((current) => current?.undo && !undo ? current : { message, focusSessionId, undo });
  }, []);

  const notifyFocusComplete = useCallback((sessionId: string) => {
    setLastSessionId(sessionId);
    if (!focusRoom && activeTab !== 'focus') notify(copy.messages.focusComplete, null, sessionId);
  }, [activeTab, copy.messages.focusComplete, focusRoom, notify]);

  function announceRunningFocus(timer: NookSnapshot['focusTimer'], now: Date) {
    const endTime = new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(now.getTime() + Math.max(0, timer.remainingSeconds) * 1_000));
    void showFocusNotification({
      title: copy.focus.notifications.runningTitle,
      body: `${copy.focus.until} ${endTime}`,
    }, { requestPermission: true }).then((result) => {
      setNotificationState(result);
    });
  }

  function announcePausedFocus() {
    void showFocusNotification({
      title: copy.focus.notifications.pausedTitle,
      body: copy.focus.privatePause,
    });
  }

  const announceCompletedFocus = useCallback((actualMinutes: number) => {
    const value = new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
      maximumFractionDigits: 2,
    }).format(actualMinutes);
    const duration = actualMinutes > 0 && actualMinutes < 1
      ? copy.focus.notifications.underOneMinute
      : `${value} ${copy.common.units.minuteShort}`;
    void showFocusNotification({
      title: copy.focus.notifications.completedTitle,
      body: copy.focus.notifications.completedBody(duration),
    });
  }, [copy.common.units.minuteShort, copy.focus.notifications, language]);

  const activateTab = useCallback((tab: Tab, targetId?: string) => {
    setActiveTab((current) => {
      const currentIndex = TAB_META.findIndex((item) => item.id === current);
      const nextIndex = TAB_META.findIndex((item) => item.id === tab);
      setTabDirection(nextIndex === currentIndex ? 'neutral' : nextIndex > currentIndex ? 'forward' : 'backward');
      return tab;
    });
    if (window.location.hash !== `#${tab}`) window.history.pushState(null, '', `#${tab}`);
    const scrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    window.requestAnimationFrame(() => {
      const target = targetId && document.getElementById(targetId);
      if (target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start', behavior: scrollBehavior });
      } else {
        scrollRef.current?.scrollTo({ top: 0, behavior: scrollBehavior });
      }
    });
  }, []);

  useEffect(() => {
    launchStartedAtRef.current = performance.now();
  }, []);

  useEffect(() => {
    const syncStorage = (event: StorageEvent) => {
      if (event.storageArea === localStorage && event.key === STORAGE_KEY) storeRef.current?.sync();
    };
    const resumeStorage = () => storeRef.current?.sync();
    const endReplacementUndo = () => {
      setToast((current) => current?.undo?.replacement ? null : current);
      setHoldUndo(false);
    };
    const initialize = window.setTimeout(() => {
      const now = new Date();
      const dayKey = toDayKey(now);
      const nowIso = now.toISOString();
      let next = DEFAULT_SNAPSHOT(now);
      let readError = false;
      let currentRaw: string | null = null;

      try {
        currentRaw = localStorage.getItem(STORAGE_KEY);
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (currentRaw) next = parseBackup(currentRaw, { now });
        else if (legacyRaw) next = parseBackup(legacyRaw, { now });
        else next = {
          ...next,
          settings: {
            ...next.settings,
            dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
          },
        };
      } catch {
        readError = true;
      }

      if (readError) {
        next = {
          ...next,
          settings: { ...next.settings, onboardingCompleted: true },
        };
      }
      next = ensureCurrentDay(next, dayKey, nowIso);
      showSnapshot(next);
      setReadBlocked(readError);
      setSaveStatus(readError ? 'error' : 'saved');
      let previous = next;
      function publish(value: NookSnapshot) {
        // This transition also runs for automatic completion and updates from another tab.
        if (previous.focusTimer.startedAt && !value.focusTimer.startedAt) {
          const finished = value.focusSessions.length > previous.focusSessions.length
            ? value.focusSessions.at(-1) : undefined;
          setCaptureDrafts((drafts) => drafts.flatMap((draft) => {
            if (draft.sessionId) return [draft];
            return finished && draft.text.trim() ? [{ ...draft, sessionId: finished.id }] : [];
          }));
        }
        if (value.focusSessions.length < previous.focusSessions.length) setCaptureDrafts([]);
        previous = value;
        showSnapshot(value);
        setToast((current) => current?.undo?.replacement && current.undo.replacement !== value ? null : current);
      }
      const store = createNookStore(next, currentRaw, readError, publish, (status) => {
        // Keep the recovery action visible while a failed save is being retried.
        setSaveStatus((previous) => previous === 'error' && status === 'saving' ? previous : status);
      });
      storeRef.current = store;
      store.update((current) => ensureCurrentDay(current, dayKey, nowIso));
      setTodayKey(dayKey);
      setSelectedNoteDay(dayKey);
      setNowMs(now.getTime());

      setStandalone(syncStandaloneViewport());

      const hash = window.location.hash.slice(1) as Tab;
      if (TAB_META.some((tab) => tab.id === hash)) setActiveTab(hash);
      else window.history.replaceState(null, '', '#home');

      // A returning workspace is interactive as soon as local data and the route are ready.
      if (next.settings.onboardingCompleted) setLaunchVisible(false);
      setHydrated(true);
    }, 0);
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    window.addEventListener('storage', syncStorage);
    window.addEventListener('pageshow', resumeStorage);
    window.addEventListener('pagehide', endReplacementUndo);
    return () => {
      window.clearTimeout(initialize);
      window.removeEventListener('storage', syncStorage);
      window.removeEventListener('pageshow', resumeStorage);
      window.removeEventListener('pagehide', endReplacementUndo);
      storeRef.current?.dispose();
      storeRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !launchVisible) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const elapsed = launchStartedAtRef.current === null
      ? 0
      : performance.now() - launchStartedAtRef.current;
    const waitForAuthoredMoment = Math.max(
      0,
      (reducedMotion ? 0 : NOOK_LAUNCH_TIMING.minimumVisible) - elapsed,
    );
    let finishTimer = 0;
    const leaveTimer = window.setTimeout(() => {
      setLaunchPhase('leaving');
      finishTimer = window.setTimeout(
        () => setLaunchVisible(false),
        reducedMotion ? NOOK_LAUNCH_TIMING.reducedLeaving : NOOK_LAUNCH_TIMING.leaving,
      );
    }, waitForAuthoredMoment);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(finishTimer);
    };
  }, [hydrated, launchVisible]);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.slice(1) as Tab;
      if (TAB_META.some((tab) => tab.id === hash)) {
        setActiveTab((current) => {
          if (current === hash) return current;
          const currentIndex = TAB_META.findIndex((item) => item.id === current);
          const nextIndex = TAB_META.findIndex((item) => item.id === hash);
          setTabDirection(nextIndex > currentIndex ? 'forward' : 'backward');
          return hash;
        });
      }
    };
    window.addEventListener('popstate', syncFromHash);
    window.addEventListener('hashchange', syncFromHash);
    return () => {
      window.removeEventListener('popstate', syncFromHash);
      window.removeEventListener('hashchange', syncFromHash);
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    const focusRoomIsDark = focusRoom !== null;
    document.documentElement.style.colorScheme = focusRoomIsDark || snapshot.settings.dark ? 'dark' : 'light';
    document.documentElement.dataset.nookTheme = snapshot.settings.dark ? 'dark' : 'light';
    document.documentElement.lang = snapshot.settings.language;
    syncNookAppChrome(focusRoomIsDark || snapshot.settings.dark);
  }, [focusRoom, snapshot]);

  useEffect(() => {
    const cadence = snapshot?.focusTimer.running ? 250 : 30_000;
    const updateClock = () => setNowMs(Date.now());
    updateClock();
    const interval = window.setInterval(updateClock, cadence);
    return () => window.clearInterval(interval);
  }, [snapshot?.focusTimer.running]);

  // A backgrounded tab can miss midnight while its clock is throttled.
  useEffect(() => {
    const refreshDay = () => {
      if (!document.hidden && todayKey !== toDayKey()) setNowMs(Date.now());
    };
    document.addEventListener('visibilitychange', refreshDay);
    return () => document.removeEventListener('visibilitychange', refreshDay);
  }, [todayKey]);

  useEffect(() => {
    if (!hydrated || !nowMs) return;
    const nextDayKey = toDayKey(nowMs);
    if (nextDayKey === todayKey) return;
    const nowIso = new Date(nowMs).toISOString();
    const advanceDay = window.setTimeout(() => {
      setTodayKey(nextDayKey);
      setSelectedNoteDay(nextDayKey);
      setSnapshot((current) => (current ? ensureCurrentDay(current, nextDayKey, nowIso) : current));
    }, 0);
    return () => window.clearTimeout(advanceDay);
  }, [hydrated, nowMs, setSnapshot, todayKey]);

  const displayedRemaining = snapshot && nowMs
    ? remainingFocusSeconds(snapshot.focusTimer, nowMs)
    : snapshot?.focusTimer.remainingSeconds ?? 0;

  useEffect(() => {
    if (!snapshot?.focusTimer.running || displayedRemaining > 0 || !snapshot.focusTimer.endsAt) return;
    if (completedTimerRef.current === snapshot.focusTimer.endsAt) return;
    completedTimerRef.current = snapshot.focusTimer.endsAt;
    const observedAt = new Date();
    const sessionId = uid('focus');
    setSnapshot((current) => {
      if (!current?.focusTimer.running || remainingFocusSeconds(current.focusTimer, observedAt) > 0) return current;
      return completeFocusSession(current, sessionId, deriveFocusCompletionTiming(current.focusTimer));
    });
    announceCompletedFocus(deriveFocusCompletionTiming(snapshot.focusTimer).actualMinutes);
    notifyFocusComplete(sessionId);
  }, [announceCompletedFocus, displayedRemaining, notifyFocusComplete, setSnapshot, snapshot?.focusTimer]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if ((backgroundBlocked && !quickOpen) || document.querySelector('.v3-task-dialog')) return;
        if (!quickOpen) quickOrigin.current = document.activeElement as HTMLElement | null;
        setQuickOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [backgroundBlocked, quickOpen]);

  useEffect(() => {
    if (!toast || (undoState && (holdUndo || dialogOpen || focusRoom))) return;
    const timeout = window.setTimeout(() => {
      setToast(null);
    }, undoState ? 8_000 : 4_800);
    return () => window.clearTimeout(timeout);
  }, [toast, undoState, holdUndo, dialogOpen, focusRoom]);

  const dailyRecord = useMemo(
    () => snapshot?.dailyRecords.find((record) => record.dayKey === todayKey),
    [snapshot?.dailyRecords, todayKey],
  );
  const activeTabIndex = Math.max(0, TAB_META.findIndex((tab) => tab.id === activeTab));
  const activeMeta = TAB_META[activeTabIndex];
  const appStyle = {
    '--active-tab-index': activeTabIndex,
    '--tab-accent': activeMeta.accent,
    '--tab-wash': activeMeta.wash,
  } as CSSProperties;

  if (!snapshot || !todayKey || !hydrated) {
    return (
      <NookI18nProvider language={language}>
        <main className="nook-app v2-app" style={appStyle}>
          {launchVisible && <NookLaunch language={language} phase={launchPhase} ready={false} />}
        </main>
      </NookI18nProvider>
    );
  }

  const readySnapshot: NookSnapshot = snapshot;
  const saveError = saveStatus === 'error'
    ? (readBlocked ? copy.messages.readError : copy.messages.saveError)
    : undefined;
  const completedSession = focusRoom && snapshot.focusSessions.length > focusRoom.sessionCount
    ? snapshot.focusSessions.at(-1) ?? null
    : null;
  const focusTimer = { ...readySnapshot.focusTimer, remainingSeconds: displayedRemaining };
  const captureDraft = captureDrafts.find((draft) => draft.sessionId === null)?.text ?? '';
  const todayTasks = readySnapshot.tasks.filter((task) => task.dayKey === todayKey);
  const capacityMinutes = dailyRecord?.capacityMinutes ?? 240;
  const replan = planOverflow(todayTasks, capacityMinutes);
  const saveLabel = saveError || copy.footer.save[saveStatus];
  const backupName = `nook-backup-${todayKey}.json`;
  const notificationHint = notificationState && notificationState !== 'shown' ? copy.focus[notificationState] : undefined;

  function announceNewAnchor(taskId: string, previousId: string | undefined, updatedAt: string) {
    const previous = todayTasks.find((task) => task.id === previousId);
    if (!previous) {
      notify(copy.messages.anchorSet(false));
      return;
    }
    notify(`“${previous.title}” ${copy.today.demoted}`, {
      label: copy.today.laneRestored,
      restore(current) {
        const chosen = current.tasks.find((task) => task.id === taskId);
        const previousTask = current.tasks.find((task) => task.id === previousId);
        if (chosen?.updatedAt !== updatedAt || previousTask?.updatedAt !== updatedAt
          || chosen.lane !== 'anchor' || previousTask.lane !== 'support' || chosen.done || previousTask.done
          || previousTask.dayKey !== todayKey || chosen.dayKey !== todayKey) return current;
        return {
          ...current,
          tasks: current.tasks.map((task) => task.id === taskId ? { ...task, lane: 'support' as const }
            : task.id === previousId ? { ...task, lane: 'anchor' as const } : task),
        };
      },
    });
  }

  function addTask(input: NewTaskInput) {
    const nowIso = new Date().toISOString();
    const taskId = uid('task');
    const title = boundedText(input.title.trim(), NOOK_INPUT_LIMITS.taskTitle);
    const category = boundedText(input.category.trim(), NOOK_INPUT_LIMITS.taskCategory);
    if (!title) return;
    const previousAnchor = todayTasks.find((task) => task.lane === 'anchor' && !task.done);
    setSnapshot((current) => {
      if (!current) return current;
      const tasks = input.lane === 'anchor'
        ? current.tasks.map((task) => (
          task.dayKey === todayKey && task.lane === 'anchor' && !task.done
            ? { ...task, lane: 'support' as TaskLane, updatedAt: nowIso }
            : task
        ))
        : current.tasks;
      return {
        ...current,
        tasks: [{
          id: taskId,
          title,
          category,
          minutes: normalizeTaskMinutesInput(input.minutes),
          done: false,
          lane: input.lane,
          dayKey: todayKey,
          createdAt: nowIso,
          updatedAt: nowIso,
          completedAt: null,
          checklist: [],
        }, ...tasks],
        selectedTaskId: taskId,
      };
    });
    if (activationStep === 'anchor' && input.lane === 'anchor') {
      setActivationStep('home');
      activateTab('home');
      return;
    }
    if (input.lane === 'anchor') announceNewAnchor(taskId, previousAnchor?.id, nowIso);
    else notify(copy.messages.taskAdded);
  }

  function repeatTask(sourceTaskId: string) {
    const source = readySnapshot.tasks.find((task) => task.id === sourceTaskId && task.dayKey < todayKey);
    if (!source) return;

    const now = new Date();
    const taskId = uid('task');
    const previousAnchor = todayTasks.find((task) => task.lane === 'anchor' && !task.done);
    setSnapshot((current) => current
      ? repeatTaskFromHistory(current, sourceTaskId, todayKey, taskId, now).snapshot
      : current);

    if (activationStep === 'anchor' && source.lane === 'anchor') {
      setActivationStep('home');
      activateTab('home');
      return;
    }
    if (source.lane === 'anchor') announceNewAnchor(taskId, previousAnchor?.id, now.toISOString());
    else notify(copy.messages.taskRepeated);
  }

  function toggleTask(taskId: string) {
    const nowIso = new Date().toISOString();
    setSnapshot((current) => ({ ...current, tasks: toggleTaskCompletion(current.tasks, taskId, nowIso) }));
  }

  function deleteTask(taskId: string) {
    const index = readySnapshot.tasks.findIndex((task) => task.id === taskId);
    const deleted = readySnapshot.tasks[index];
    if (!deleted) return;
    const wasSelected = readySnapshot.selectedTaskId === taskId;
    setSnapshot((current) => current ? {
      ...current,
      tasks: current.tasks.filter((task) => task.id !== taskId),
      selectedTaskId: current.selectedTaskId === taskId ? null : current.selectedTaskId,
    } : current);
    notify(copy.messages.taskRemoved, {
      label: copy.messages.taskRestored,
      restore(current) {
        if (current.tasks.some((task) => task.id === taskId)) return current;
        const hasAnchor = current.tasks.some((task) => task.dayKey === deleted.dayKey && task.lane === 'anchor' && !task.done);
        const restored = hasAnchor && !deleted.done && deleted.lane === 'anchor'
          ? { ...deleted, lane: 'support' as const } : deleted;
        const tasks = [...current.tasks];
        tasks.splice(index, 0, restored);
        return { ...current, tasks, selectedTaskId: current.selectedTaskId ?? (wasSelected ? taskId : null) };
      },
    });
  }

  function changeTaskLane(taskId: string, lane: TaskLane) {
    const chosen = todayTasks.find((task) => task.id === taskId);
    if (!chosen || chosen.lane === lane) return;
    const previous = lane === 'anchor' && !chosen.done
      ? todayTasks.find((task) => !task.done && task.lane === 'anchor') : undefined;
    const nowIso = new Date().toISOString();
    setSnapshot((current) => ({
      ...current,
      tasks: current.tasks.map((task) => {
        if (task.id === taskId) return { ...task, lane, updatedAt: nowIso };
        if (lane === 'anchor' && !chosen.done && task.dayKey === todayKey && task.lane === 'anchor' && !task.done) {
          return { ...task, lane: 'support' as const, updatedAt: nowIso };
        }
        return task;
      }),
    }));
    if (previous) notify(`“${previous.title}” ${copy.today.demoted}`, {
      label: copy.today.laneRestored,
      restore(current) {
        const changed = current.tasks.find((task) => task.id === taskId);
        const displaced = current.tasks.find((task) => task.id === previous.id);
        if (changed?.updatedAt !== nowIso || displaced?.updatedAt !== nowIso) return current;
        return { ...current, tasks: current.tasks.map((task) => task === changed
          ? { ...task, lane: chosen.lane } : task === displaced ? { ...task, lane: previous.lane } : task) };
      },
    });
  }

  function focusTask(taskId: string, confirmed = false) {
    const task = readySnapshot.tasks.find((item) => item.id === taskId);
    if (!task) return;
    const timer = readySnapshot.focusTimer;
    const previous = readySnapshot.tasks.find((item) => item.id === timer.taskId);
    const customIntention = timer.intention.trim() && timer.intention.trim() !== previous?.title;
    if (!confirmed && timer.taskId !== taskId && (timer.startedAt || customIntention)) {
      setSwitchTaskId(taskId);
      return;
    }
    setSwitchTaskId(null);
    setSnapshot((current) => ({
      ...current,
      selectedTaskId: taskId,
      focusTimer: {
        ...current.focusTimer,
        taskId,
        intention: current.focusTimer.taskId === taskId && current.focusTimer.intention.trim()
          ? current.focusTimer.intention : task.title,
      },
    }));
    setActivationStep('idle');
    activateTab('focus');
  }

  function setCapacity(minutes: number) {
    const safeMinutes = Math.max(0, Math.min(1_440, Math.round(minutes)));
    const nowIso = new Date().toISOString();
    setSnapshot((current) => current
      ? upsertDailyRecord(current, todayKey, { capacityMinutes: safeMinutes }, nowIso)
      : current);
  }

  function submitMorningPlan(values: MorningPlanValues) {
    const continuesActivation = activationStep === 'morning';
    const nowIso = new Date().toISOString();
    setSnapshot((current) => current
      ? upsertDailyRecord(current, todayKey, {
        energy: values.energy as EnergyLevel,
        capacityMinutes: values.capacityMinutes,
        openedAt: current.dailyRecords.find((record) => record.dayKey === todayKey)?.openedAt ?? nowIso,
      }, nowIso)
      : current);
    setMorningPlanOpen(false);
    if (continuesActivation) {
      setActivationStep('anchor');
      activateTab('today');
    } else {
      notify(copy.messages.morningSaved);
    }
  }

  function restoreActionOrigin() {
    const origin = quickOrigin.current;
    requestAnimationFrame(() => {
      const fallback = document.getElementById(`v2-dock-tab-${activeTab}`);
      (origin?.isConnected && origin !== document.body ? origin : fallback)?.focus({ preventScroll: true });
    });
  }

  function dismissClosingDay() {
    setClosingDayKey(null);
    restoreActionOrigin();
  }

  function submitCloseDay(values: CloseDayValues) {
    if (!closingDayKey) return;
    const nowIso = new Date().toISOString();
    // An edit belongs to the original day, even if the dialog spans midnight.
    setSnapshot((current) => {
      const record = current.dailyRecords.find((day) => day.dayKey === closingDayKey);
      return upsertDailyRecord(current, closingDayKey, {
        closingEnergy: values.closingEnergy as EnergyLevel,
        closingNote: values.closingNote,
        closedAt: record?.closedAt ?? nowIso,
      }, nowIso);
    });
    dismissClosingDay();
    notify(closingRecord?.closedAt ? copy.messages.reflectionUpdated : copy.messages.dayClosed);
  }

  function addHabit(input: NewHabitInput) {
    const nowIso = new Date().toISOString();
    const label = boundedText(input.label.trim(), NOOK_INPUT_LIMITS.habitLabel);
    const minimum = boundedText(input.minimum.trim(), NOOK_INPUT_LIMITS.habitMinimum);
    if (!label || !minimum) return;
    const habit: Habit = {
      id: uid('habit'),
      label,
      mark: Array.from(label)[0]?.toLocaleUpperCase() ?? 'H',
      minimum,
      cadence: 'Daily',
      createdAt: nowIso,
      updatedAt: nowIso,
      archivedAt: null,
      legacyCount: null,
      legacyCheckedToday: null,
    };
    setSnapshot((current) => current ? { ...current, habits: [...current.habits, habit] } : current);
    notify(copy.messages.habitAdded);
    requestAnimationFrame(() => {
      const added = document.getElementById(`habit-${habit.id}`);
      added?.focus({ preventScroll: true });
      added?.scrollIntoView({ block: 'center' });
    });
  }

  function toggleHabitToday(habitId: string, nextValue: number) {
    const nowIso = new Date().toISOString();
    const value = Math.max(0, Math.round(nextValue));
    const newLogId = uid('habit-log');
    setSnapshot((current) => {
      if (!current) return current;
      const existing = current.habitLogs.find((log) => log.habitId === habitId && log.dayKey === todayKey);
      const nextLog = {
        id: existing?.id ?? newLogId,
        habitId,
        dayKey: todayKey,
        value,
        completedAt: value > 0 ? nowIso : null,
        note: existing?.note ?? '',
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      return {
        ...current,
        habitLogs: existing
          ? current.habitLogs.map((log) => log.id === existing.id ? nextLog : log)
          : [...current.habitLogs, nextLog],
      };
    });
  }

  function updateHabitMinimum(habitId: string, minimum: string) {
    const nextMinimum = boundedText(minimum.trim(), NOOK_INPUT_LIMITS.habitMinimum);
    if (!nextMinimum) return;
    const nowIso = new Date().toISOString();
    setSnapshot((current) => current ? {
      ...current,
      habits: current.habits.map((habit) => habit.id === habitId
        ? { ...habit, minimum: nextMinimum, updatedAt: nowIso }
        : habit),
    } : current);
  }

  function setFocusPreset(minutes: number) {
    if (readySnapshot.focusTimer.startedAt || readySnapshot.focusTimer.pausedAt) return;
    setSnapshot((current) => {
      if (current.focusTimer.startedAt || current.focusTimer.pausedAt) return current;
      const next = createFocusTimer(minutes);
      return {
        ...current,
        focusTimer: {
          ...next,
          taskId: current.focusTimer.taskId,
          intention: current.focusTimer.intention,
          distractions: current.focusTimer.distractions,
          sessionNote: current.focusTimer.sessionNote,
        },
      };
    });
    completedTimerRef.current = null;
  }

  function toggleTimer() {
    const now = new Date();
    const currentTimer = readySnapshot.focusTimer;
    if (!currentTimer.startedAt) setLastSessionId(null);
    if (currentTimer.running) announcePausedFocus();
    else {
      completedTimerRef.current = null;
      focusCompletionInFlightRef.current = false;
      announceRunningFocus(currentTimer, now);
    }
    setSnapshot((current) => {
      if (!current) return current;
      const timer = current.focusTimer;
      if (timer.running) {
        return {
          ...current,
          focusTimer: {
            ...timer,
            running: false,
            remainingSeconds: remainingFocusSeconds(timer, now),
            endsAt: null,
            pausedAt: now.toISOString(),
          },
        };
      }
      const remainingSeconds = timer.remainingSeconds > 0
        ? timer.remainingSeconds
        : timer.presetMinutes * 60;
      const elapsedSeconds = Math.max(
        0,
        timer.presetMinutes * 60 - remainingSeconds,
      );
      return {
        ...current,
        focusTimer: {
          ...timer,
          running: true,
          remainingSeconds,
          // Rebuild the active start time from focused seconds so paused time
          // never inflates the completed session duration.
          startedAt: new Date(now.getTime() - elapsedSeconds * 1_000).toISOString(),
          endsAt: new Date(now.getTime() + remainingSeconds * 1_000).toISOString(),
          pausedAt: null,
        },
      };
    });
  }

  function completeTimerEarly() {
    const timer = readySnapshot.focusTimer;
    if (!timer.startedAt || focusCompletionInFlightRef.current) return;
    focusCompletionInFlightRef.current = true;
    const now = new Date();
    const timing = deriveEarlyFocusCompletionTiming(timer, now);
    const sessionId = uid('focus');
    completedTimerRef.current = timer.endsAt ?? timing.endedAt;
    setSnapshot((current) => current.focusTimer.startedAt === timer.startedAt
      ? completeFocusSession(current, sessionId, timing)
      : current);
    announceCompletedFocus(timing.actualMinutes);
    notifyFocusComplete(sessionId);
  }

  function enterFocusRoom(source: HTMLElement | null) {
    function readRect(element: Element | null) {
      if (!(element instanceof HTMLElement)) return undefined;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return undefined;
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    }

    const surface = readRect(source);
    setFocusRoom({
      origin: surface ? {
        surface,
        digits: readRect(source?.querySelector('.v2-focus-timer__digits, .v3-focus-banner__time') ?? null),
        intention: readRect(source?.querySelector('.v2-field-group--on-dark, .v3-focus-banner__copy') ?? null),
        actions: readRect(source?.querySelector('.v2-focus-timer__actions, .v3-focus-banner .v2-button') ?? null),
      } : null,
      sessionCount: readySnapshot.focusSessions.length,
    });
  }

  function changeCaptureDraft(text: string) {
    setCaptureDrafts((drafts) => {
      const finished = drafts.filter((draft) => draft.sessionId !== null);
      return text ? [...finished, { sessionId: null, text }] : finished;
    });
  }

  function resolveCaptureDraft(draft: CaptureDraft, keep: boolean) {
    if (keep) {
      setSnapshot((current) => ({
        ...current,
        focusSessions: current.focusSessions.map((session) => {
          if (session.id !== draft.sessionId) return session;
          const pending = session.pendingCaptures ?? [];
          if (pending.length >= NOOK_INPUT_LIMITS.distractions) return session;
          return {
            ...session,
            distractions: session.distractions + 1,
            pendingCaptures: [...pending, draft.text.trim()],
          };
        }),
      }));
    }
    setCaptureDrafts((drafts) => drafts.filter((item) => item !== draft));
  }

  function addFocusDistraction(distraction: string) {
    setSnapshot((current) => {
      if (!current || current.focusTimer.distractions.length >= NOOK_INPUT_LIMITS.distractions) {
        return current;
      }
      const nextDistraction = boundedText(distraction.trim(), NOOK_INPUT_LIMITS.distraction);
      if (!nextDistraction) return current;
      return {
        ...current,
        focusTimer: {
          ...current.focusTimer,
          distractions: [...current.focusTimer.distractions, nextDistraction],
        },
      };
    });
  }

  function removeThought(index: number) {
    const timer = readySnapshot.focusTimer;
    const removed = timer.distractions[index];
    if (!removed) return;
    const beforeCount = readySnapshot.focusSessions.length;
    const remaining = timer.distractions.filter((_, i) => i !== index);
    setSnapshot((current) => current.focusTimer.distractions[index] !== removed ? current : ({
      ...current, focusTimer: {
        ...current.focusTimer,
        distractions: current.focusTimer.distractions.filter((_, i) => i !== index),
      },
    }));
    notify(copy.focus.removed, {
      label: copy.focus.restored,
      restore(current) {
        const thoughts = current.focusTimer.distractions;
        if (current.focusSessions.length !== beforeCount || thoughts.length >= NOOK_INPUT_LIMITS.distractions
          || !remaining.every((thought, i) => thoughts[i] === thought)) return current;
        const distractions = [...thoughts];
        distractions.splice(index, 0, removed);
        return { ...current, focusTimer: { ...current.focusTimer, distractions } };
      },
    });
  }

  function resetTimer() {
    setSnapshot((current) => {
      if (current.focusTimer.startedAt !== readySnapshot.focusTimer.startedAt) return current;
      const next = createFocusTimer(current.focusTimer.presetMinutes);
      return {
        ...current,
        focusTimer: {
          ...next,
          taskId: current.focusTimer.taskId,
          intention: current.focusTimer.intention,
          distractions: current.focusTimer.distractions,
          sessionNote: current.focusTimer.sessionNote,
        },
      };
    });
    focusCompletionInFlightRef.current = false;
    completedTimerRef.current = null;
    void dismissFocusNotification();
  }

  function replanOverflow() {
    if (!capacityMinutes || !replan.moves.length) return;
    const movedIds = new Set(replan.moves.map((task) => task.id));
    const tomorrow = addDays(todayKey, 1);
    const nowIso = new Date().toISOString();
    setSnapshot((current) => current ? {
      ...current,
      tasks: current.tasks.map((task) => movedIds.has(task.id) && !task.done && task.lane !== 'anchor' && task.dayKey === todayKey
        ? { ...task, dayKey: tomorrow, updatedAt: nowIso }
        : task),
    } : current);
    const remaining = `${replan.remaining}/${capacityMinutes} ${copy.common.units.minuteShort}`;
    const overflow = replan.remaining > capacityMinutes
      ? ` · ${copy.today.overflow} ${replan.remaining - capacityMinutes} ${copy.common.units.minuteShort}` : '';
    notify(`${copy.messages.replanMoved(movedIds.size)} ${copy.today.left} ${remaining}${overflow}`, {
      label: copy.messages.previousPlanRestored,
      restore: (current) => ({
        ...current,
        tasks: current.tasks.map((task) => movedIds.has(task.id) && task.dayKey === tomorrow && task.updatedAt === nowIso
          ? { ...task, dayKey: todayKey } : task),
      }),
    });
  }

  function changeNoteContent(dayKey: string, content: string) {
    if (!isDayKey(dayKey)) return;
    const nowIso = new Date().toISOString();
    const nextContent = boundedText(content, NOOK_INPUT_LIMITS.noteContent);
    const existing = readySnapshot.notes.find((note) => note.dayKey === dayKey);
    storeRef.current?.editNote({
      id: existing?.id ?? `note-${dayKey}`,
      dayKey, content: nextContent,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    });
  }

  function selectNoteDay(dayKey: string) {
    if (isDayKey(dayKey)) setSelectedNoteDay(dayKey);
  }

  function applyNoteTemplate(dayKey: string, templateId: NoteTemplateId) {
    const existing = readySnapshot.notes.find((note) => note.dayKey === dayKey)?.content ?? '';
    const template = {
      'morning-plan': copy.notes.templates.morningPlan.content,
      'close-day': copy.notes.templates.closeDay.content,
      'weekly-reflection': copy.notes.templates.weeklyReflection.content,
    }[templateId];
    const insert = appendNoteTemplate(existing, template);
    if (!insert) {
      notify(copy.notes.full);
      return null;
    }
    changeNoteContent(dayKey, insert.next);
    notify(copy.messages.templateAdded, {
      label: copy.notes.undone,
      restore(current) {
        const target = current.notes.find((note) => note.dayKey === dayKey);
        if (!target?.content.startsWith(insert.next)) return current;
        return {
          ...current,
          notes: current.notes.map((note) => note === target
            ? { ...note, content: existing + note.content.slice(insert.next.length), updatedAt: new Date().toISOString() }
            : note),
        };
      },
    });
    return insert.start;
  }

  function exportBackup() {
    const blob = new Blob([serializeBackup(readySnapshot, { pretty: true })], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = backupName;
    link.click();
    URL.revokeObjectURL(url);
  }

  function reviewCapture(sessionId: string, index: number, thought: string, action: 'move' | 'discard') {
    const now = new Date().toISOString();
    let changed = false;
    setSnapshot((current) => {
      const next = reviewFocusCapture(current, sessionId, index, thought, action, now);
      changed = next !== current;
      return next;
    });
    return changed;
  }

  function restoreCapture(session: NookSnapshot['focusSessions'][number], index: number) {
    let restored = false;
    setSnapshot((current) => {
      const next = restoreFocusCapture(current, session, index);
      restored = next !== current;
      return next;
    });
    return restored;
  }

  function confirmImport() {
    if (!pendingImport) return;
    const imported = ensureCurrentDay(pendingImport.snapshot, todayKey, new Date().toISOString());
    replaceWithUndo(imported, 'import', getNookCopy(imported.settings.language).messages.backupImported);
    setPendingImport(null);
    setSelectedNoteDay(todayKey);
  }

  function confirmReset() {
    const fresh = DEFAULT_SNAPSHOT(new Date());
    const replacement = { ...fresh, settings: readySnapshot.settings };
    replaceWithUndo(replacement, 'reset', copy.messages.dataReset);
    setSelectedNoteDay(todayKey);
    setResetConfirmOpen(false);
  }

  function replaceWithUndo(replacement: NookSnapshot, mode: 'reset' | 'import', message: string) {
    setReadBlocked(false);
    setCaptureDrafts([]);
    setHoldUndo(false);
    setToast(null);
    storeRef.current?.replace(replacement, mode, (previous) => {
      notify(message, {
        label: copy.messages.previousDataRestored, replacement, restore: () => previous,
      });
    });
  }

  function undoLastAction() {
    if (!undoState) return;
    let restored = false;
    setSnapshot((current) => {
      if (undoState.replacement && JSON.stringify(undoState.replacement) !== JSON.stringify(current)) return current;
      const next = undoState.restore(current);
      restored = next !== current;
      return next;
    });
    setHoldUndo(false);
    setToast({ message: restored ? undoState.label : copy.messages.undoExpired });
  }

  function runQuickAction(actionId: QuickActionId) {
    setQuickOpen(false);
    if (actionId === 'morning') setMorningPlanOpen(true);
    else if (actionId === 'add') setTaskDialogRequested(true);
    else if (actionId === 'today') activateTab('today');
    else if (actionId === 'focus') activateTab('focus');
    else if (actionId === 'close') setClosingDayKey(todayKey);
    else setBackupOpen(true);
  }

  function changeLanguage(language: Language) {
    setSnapshot((current) => current ? {
      ...current,
      settings: { ...current.settings, language },
    } : current);
  }

  function completeOnboarding({ openMorningPlan }: { openMorningPlan: boolean }) {
    const shouldGuideFirstPlan = openMorningPlan
      && !dailyRecord?.openedAt
      && !readySnapshot.tasks.some((task) => task.dayKey === todayKey);
    if (replayingGuide) setReplayingGuide(false);
    else setSnapshot((current) => ({
      ...current,
      settings: { ...current.settings, onboardingCompleted: true },
    }));
    setActivationStep(shouldGuideFirstPlan ? 'morning' : 'idle');
    if (openMorningPlan) setMorningPlanOpen(true);
    else {
      window.requestAnimationFrame(() => {
        document.getElementById(`v2-dock-tab-${activeTab}`)?.focus();
      });
    }
  }

  function replayOnboarding() {
    setBackupOpen(false);
    setActivationStep('idle');
    setReplayingGuide(true);
  }

  const closingRecord = closingDayKey
    ? readySnapshot.dailyRecords.find((day) => day.dayKey === closingDayKey) ?? createDailyRecord(closingDayKey)
    : null;
  const quickActionLabels: Record<QuickActionId, string> = {
    morning: copy.dialogs.quickActions.openMorning,
    today: copy.dialogs.quickActions.reviewToday,
    add: copy.today.capture.addTask,
    focus: copy.dialogs.quickActions.startFocus,
    close: dailyRecord?.closedAt ? copy.dialogs.closeDay.edit : copy.dialogs.quickActions.closeDay,
    backup: copy.dialogs.quickActions.backup,
  };

  return (
    <NookI18nProvider language={language}>
      <main
        className={`nook-app v2-app${snapshot.settings.dark ? ' is-dark' : ''}${standalone ? ' is-standalone' : ''}${dialogOpen || focusRoom ? ' has-dialog' : ''}`}
        style={appStyle}
      >
      {launchVisible && (
      <NookLaunch
        language={snapshot.settings.language}
        phase={launchPhase}
        dark={snapshot.settings.dark}
      />
      )}

      <div
        className="nook-shell v2-shell"
        aria-hidden={backgroundBlocked ? true : undefined}
        inert={backgroundBlocked ? true : undefined}
      >
        <NookHeader
          activeTab={activeTab}
          isDark={snapshot.settings.dark}
          onGoHome={() => activateTab('home')}
          onToggleTheme={() => setSnapshot((current) => current ? {
            ...current,
            settings: { ...current.settings, dark: !current.settings.dark },
          } : current)}
          onOpenSettings={() => setBackupOpen(true)}
        />

        {saveError && (
          <aside className="v3-storage-warning" role="alert">
            <span>{saveError}</span>
            <button type="button" className="v2-button-secondary" onClick={readBlocked ? () => setBackupOpen(true) : exportBackup}>
              {readBlocked ? copy.dialogs.quickActions.backup : copy.dialogs.backup.exportTitle}
            </button>
          </aside>
        )}

        <section
          ref={scrollRef}
          className="nook-scroll v2-scroll"
          aria-hidden={dialogOpen ? true : undefined}
          inert={dialogOpen ? true : undefined}
        >
          <div className="v2-content">
            {focusTimer.startedAt && activeTab !== 'focus' && (
              <aside className="v3-focus-banner" data-paused={!focusTimer.running} aria-label={copy.focus.room.title}>
                {focusTimer.running
                  ? <Timer size={26} weight="bold" aria-hidden="true" />
                  : <Pause size={26} weight="bold" aria-hidden="true" />}
                <div className="v3-focus-banner__copy">
                  <p className="v3-focus-banner__title" role="status">
                    {focusTimer.running ? copy.focus.room.runningTitle : copy.focus.room.pausedTitle}
                  </p>
                  <p className="v3-focus-banner__intention" title={focusTimer.intention}>
                    {focusTimer.intention.trim() || copy.focus.room.intentionFallback}
                  </p>
                </div>
                {focusTimer.distractions.length > 0 && (
                  <button type="button" className="nook-thought-link" onClick={() => {
                    activateTab('focus');
                    requestAnimationFrame(() => {
                      const pad = document.getElementById('v2-distraction-title');
                      pad?.focus({ preventScroll: true });
                      pad?.scrollIntoView({ block: 'start' });
                    });
                  }}>{copy.focus.list} · {focusTimer.distractions.length}</button>
                )}
                <span className="v3-focus-banner__time" aria-label={copy.focus.timer.remaining(formatTimer(displayedRemaining))}>
                  {formatTimer(displayedRemaining)}
                </span>
                <button className="v2-button" type="button" aria-haspopup="dialog" onClick={(event) => enterFocusRoom(event.currentTarget.closest('aside'))}>
                  <ArrowsOut {...actionIcon} />
                  {copy.focus.room.expand}
                </button>
              </aside>
            )}
            <section
              key={activeTab}
              id="nook-tab-panel"
              className="tab-stage"
              role="tabpanel"
              aria-labelledby={`v2-dock-tab-${activeTab}`}
              data-direction={tabDirection}
            >
              {activeTab === 'home' && (
                <HomeView
                  dayKey={todayKey}
                  dailyRecords={snapshot.dailyRecords}
                  tasks={snapshot.tasks}
                  habits={snapshot.habits}
                  habitLogs={snapshot.habitLogs}
                  focusSessions={snapshot.focusSessions}
                  guideNextMove={activationStep === 'home'}
                  notes={snapshot.notes}
                  onNavigate={activateTab}
                  onOpenTodayNote={() => {
                    setSelectedNoteDay(todayKey);
                    activateTab('notes');
                  }}
                  onFocusTask={focusTask}
                  onOpenMorningPlan={() => setMorningPlanOpen(true)}
                  onCloseDay={() => {
                    quickOrigin.current = document.activeElement as HTMLElement | null;
                    setClosingDayKey(todayKey);
                  }}
                />
              )}

              {activeTab === 'today' && (
                <>
                  <TodayView
                    dayKey={todayKey}
                    dailyRecord={dailyRecord}
                    guideAnchor={activationStep === 'anchor'}
                    tasks={snapshot.tasks}
                    onAddTask={addTask}
                    onRepeatTask={repeatTask}
                    onToggleTask={toggleTask}
                    onDeleteTask={deleteTask}
                    onChangeTaskLane={changeTaskLane}
                    onSetCapacity={setCapacity}
                    onFocusTask={focusTask}
                  />
                  <PremiumPreview
                    className="v2-owner-tool v3-today-replan"
                    title={copy.premium.replan.title}
                    description={copy.premium.replan.description}
                  >
                    <div className="v2-replan" id="nook-replan" tabIndex={-1}>
                      <div>
                        <p>{!capacityMinutes ? copy.today.unset : !replan.excess ? copy.premium.replan.fits
                          : replan.moves.length ? copy.premium.replan.overCapacity(replan.excess) : copy.today.noMove}</p>
                        {replan.moves.length > 0 && (
                          <ol className="nook-moves">
                            {replan.moves.map((task) => (
                              <li key={task.id}>
                                <span>{task.title}</span>
                                <small>{copy.today.lanes[task.lane].label} · {task.minutes} {copy.common.units.minuteShort}</small>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                      {!capacityMinutes ? (
                        <button type="button" className="v2-button v2-button--primary" onClick={() => {
                          const field = document.querySelector<HTMLInputElement>('.v2-capacity__input');
                          field?.focus();
                          field?.select();
                          field?.scrollIntoView({ block: 'center' });
                        }}>{copy.today.setTime}</button>
                      ) : replan.moves.length > 0 && (
                        <button className="v2-button v2-button--primary" type="button" onClick={replanOverflow}>
                          {copy.today.tomorrow} · {replan.minutes} {copy.common.units.minuteShort}
                        </button>
                      )}
                    </div>
                  </PremiumPreview>
                </>
              )}

              {activeTab === 'habits' && (
                <>
                  <HabitsView
                    dayKey={todayKey}
                    habits={snapshot.habits.filter((habit) => !habit.archivedAt)}
                    habitLogs={snapshot.habitLogs}
                    onAddHabit={addHabit}
                    onToggleToday={toggleHabitToday}
                  />
                  <RoutineDesigner
                    habits={snapshot.habits}
                    onUpdate={updateHabitMinimum}
                    saveLabel={saveLabel}
                  />
                </>
              )}

              {activeTab === 'focus' && (
                <>
                  <FocusView
                    saveLabel={saveLabel}
                    lastSessionId={lastSessionId}
                    captureReview={<FocusCaptures sessions={snapshot.focusSessions} drafts={captureDrafts}
                      onResolveDraft={resolveCaptureDraft} onReview={reviewCapture} onRestore={restoreCapture} />}
                    distractionDraft={captureDraft}
                    onChangeDraft={changeCaptureDraft}
                    dayKey={todayKey}
                    dayClosed={Boolean(dailyRecord?.closedAt)}
                    timer={focusTimer}
                    sessions={snapshot.focusSessions}
                    onSetPreset={setFocusPreset}
                    onToggleTimer={toggleTimer}
                    onCompleteTimer={completeTimerEarly}
                    onEnterFocus={enterFocusRoom}
                    onResetTimer={resetTimer}
                    onChangeIntention={(intention) => setSnapshot((current) => current ? {
                      ...current,
                      focusTimer: {
                        ...current.focusTimer,
                        intention: boundedText(intention, NOOK_INPUT_LIMITS.focusIntention),
                      },
                    } : current)}
                    onAddDistraction={addFocusDistraction}
                    onRemoveDistraction={removeThought}
                    onChangeSessionNote={(sessionNote) => setSnapshot((current) => current ? {
                      ...current,
                      focusTimer: {
                        ...current.focusTimer,
                        sessionNote: boundedText(sessionNote, NOOK_INPUT_LIMITS.sessionNote),
                      },
                    } : current)}
                  />
                  <details className="v2-owner-tool v3-focus-profiles">
                    <summary>{copy.premium.profiles.title} · {copy.common.premiumPreview}</summary>
                    <p>{focusTimer.startedAt || focusTimer.pausedAt ? copy.focus.durationLocked : copy.premium.profiles.description}</p>
                    <div className="v2-profile-list" aria-label={copy.premium.profiles.groupLabel}>
                      {focusProfiles(copy).map(({ label, minutes }) => (
                        <button key={minutes} className="v2-profile" type="button"
                          disabled={Boolean(focusTimer.startedAt || focusTimer.pausedAt)}
                          onClick={() => setFocusPreset(minutes)}
                          aria-pressed={focusTimer.presetMinutes === minutes}>
                          <strong>{label}</strong><span>{minutes} {copy.common.units.minuteShort}</span>
                        </button>
                      ))}
                    </div>
                  </details>
                </>
              )}

              {activeTab === 'notes' && (
                <NotesView
                  todayKey={todayKey}
                  saveLabel={saveLabel}
                  saveError={saveError}
                  dailyRecords={snapshot.dailyRecords}
                  notes={snapshot.notes}
                  selectedDayKey={selectedNoteDay}
                  onSelectDay={selectNoteDay}
                  onChangeContent={changeNoteContent}
                  onApplyTemplate={applyNoteTemplate}
                />
              )}
            </section>

            <footer className="v2-footer">
              <p>{copy.footer.privacy}</p>
              <p className={saveStatus === 'error' ? 'is-error' : ''} role="status" aria-live="polite">
                {copy.footer.save[saveStatus]}
              </p>
              <button className="v2-footer-action" type="button" onClick={(event) => { quickOrigin.current = event.currentTarget; setQuickOpen(true); }}>
                {copy.footer.quickActions}
              </button>
            </footer>
          </div>
        </section>
      </div>

      <div
        aria-hidden={backgroundBlocked ? true : undefined}
        inert={backgroundBlocked ? true : undefined}
      >
        <NookDock
          activeTab={activeTab}
          onTabChange={activateTab}
          focusRunning={snapshot.focusTimer.running}
        />
      </div>

      {focusRoom && (
        <FocusRoom
          origin={focusRoom.origin}
          timer={focusTimer}
          completedSession={completedSession}
          notificationHint={notificationHint}
          saveError={saveError}
          captureReview={completedSession && <FocusCaptures sessions={[completedSession]} drafts={captureDrafts}
            onResolveDraft={resolveCaptureDraft} onReview={reviewCapture} onRestore={restoreCapture} />}
          quickCaptureDraft={captureDraft}
          onChangeDraft={changeCaptureDraft}
          onAddDistraction={addFocusDistraction}
          onClose={() => {
            setFocusRoom(null);
            if (!snapshot.focusTimer.startedAt) activateTab('focus');
          }}
          onToggleTimer={toggleTimer}
          onCompleteTimer={completeTimerEarly}
          onResetTimer={resetTimer}
        />
      )}

      <MorningPlanDialog
        key={String(morningPlanOpen)}
        open={morningPlanOpen}
        record={dailyRecord ?? createDailyRecord(todayKey)}
        onClose={() => {
          setMorningPlanOpen(false);
          if (activationStep === 'morning') setActivationStep('idle');
        }}
        onSubmit={submitMorningPlan}
      />
      {closingRecord && (
        <CloseDayDialog
          open
          record={closingRecord}
          onClose={dismissClosingDay}
          onSubmit={submitCloseDay}
        />
      )}
      {backupOpen && (
        <BackupDialog
          backupName={backupName}
          onQuick={() => {
            setBackupOpen(false);
            quickOrigin.current = document.getElementById('nook-settings-trigger');
            setQuickOpen(true);
          }}
          language={snapshot.settings.language}
          onClose={() => setBackupOpen(false)}
          onLanguageChange={changeLanguage}
          onReplayOnboarding={replayOnboarding}
          onExport={exportBackup}
          onImport={(imported, fileName) => {
            setPendingImport({ snapshot: imported, fileName });
            setBackupOpen(false);
          }}
          onReset={() => {
            setBackupOpen(false);
            setResetConfirmOpen(true);
          }}
        />
      )}

      {switchTask && (
        <ModalFrame labelId="switch-task-title" descriptionId="switch-task-description" onClose={() => setSwitchTaskId(null)}>
          <div className="v2-dialog-heading">
            <h2 className="v2-dialog-title" id="switch-task-title">{copy.focus.switchTitle}</h2>
            <p className="v3-intention-change">
              {focusTimer.intention.trim() || copy.focus.room.intentionFallback}
              <span aria-hidden="true"> → </span>
              <strong>{switchTask.title}</strong>
            </p>
            <p className="v2-dialog-description" id="switch-task-description">
              {focusTimer.startedAt ? copy.focus.switchActive : copy.focus.switchDraft}
            </p>
          </div>
          <div className="v2-dialog-actions">
            <button className="v2-button-secondary" type="button" onClick={() => setSwitchTaskId(null)}>
              {copy.focus.keepTask}
            </button>
            <button className="v2-button-primary" type="button" onClick={() => focusTask(switchTask.id, true)}>
              {copy.focus.switchTask}
            </button>
          </div>
        </ModalFrame>
      )}

      {taskDialogRequested && (
        <TaskCaptureDialog open todayTasks={todayTasks} onAddTask={addTask} closeCapture={() => {
          setTaskDialogRequested(false);
          restoreActionOrigin();
        }} />
      )}
      {quickOpen && (
        <ModalFrame labelId="quick-actions-title" onClose={() => setQuickOpen(false)}>
          <div className="v2-dialog-heading">
            <p className="v2-dialog-kicker">{copy.dialogs.quickActions.kicker}</p>
            <h2 className="v2-dialog-title" id="quick-actions-title">{copy.dialogs.quickActions.title}</h2>
          </div>
          <div className="v2-command-list">
            {QUICK_ACTIONS.map(({ id: actionId, icon: ActionIcon, group }) => (
              <div key={actionId}>
                {group && <h3 className="nook-command-group">{copy.dialogs.quickActions[group]}</h3>}
                <button
                  className="v2-command"
                  type="button"
                  onClick={() => runQuickAction(actionId)}
                >
                  {actionId === 'close' && dailyRecord?.closedAt ? <NotePencil {...actionIcon} /> : <ActionIcon {...actionIcon} />}
                  <span>{quickActionLabels[actionId]}</span>
                </button>
              </div>
            ))}
          </div>
        </ModalFrame>
      )}

      {pendingImport && (
        <ModalFrame
          labelId="confirm-import-title"
          descriptionId="confirm-import-description"
          onClose={() => setPendingImport(null)}
        >
          <div className="v2-dialog-heading">
            <p className="v2-dialog-kicker">{copy.dialogs.importConfirm.kicker}</p>
            <h2 className="v2-dialog-title" id="confirm-import-title">{copy.dialogs.importConfirm.title}</h2>
            <p className="v2-dialog-description" id="confirm-import-description">
              <strong className="v3-import-name">{pendingImport.fileName}</strong>
              {copy.dialogs.backup.undoHint}
            </p>
          </div>
          <BackupComparison current={snapshot} incoming={pendingImport.snapshot} />
          <div className="v2-dialog-actions">
            <button data-safe className="v2-button-secondary" type="button" onClick={() => setPendingImport(null)}>
              {copy.dialogs.importConfirm.keep}
            </button>
            <button className="v2-button-primary" type="button" onClick={confirmImport}>
              {copy.dialogs.importConfirm.replace}
            </button>
          </div>
        </ModalFrame>
      )}

      {resetConfirmOpen && (
        <ModalFrame
          labelId="confirm-reset-title"
          descriptionId="confirm-reset-description"
          onClose={() => setResetConfirmOpen(false)}
        >
          <div className="v2-dialog-heading">
            <p className="v2-dialog-kicker">{copy.dialogs.resetConfirm.kicker}</p>
            <h2 className="v2-dialog-title" id="confirm-reset-title">{copy.dialogs.resetConfirm.title}</h2>
            <p className="v2-dialog-description" id="confirm-reset-description">
              {copy.dialogs.resetConfirm.description} {copy.dialogs.resetConfirm.undoHint}
            </p>
          </div>
          <div className="v2-dialog-actions">
            <button data-safe className="v2-button-secondary" type="button" onClick={() => setResetConfirmOpen(false)}>
              {copy.dialogs.resetConfirm.keep}
            </button>
            <button className="v2-button-secondary" type="button" onClick={exportBackup}>{copy.dialogs.backup.exportTitle}</button>
            <button className="v2-button-danger" type="button" onClick={confirmReset}>
              {copy.dialogs.resetConfirm.reset}
            </button>
          </div>
        </ModalFrame>
      )}

      {toast && (
        <div className="v2-toast" role="status" aria-live="polite"
          onFocus={() => setHoldUndo(true)} onBlur={() => setHoldUndo(false)}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHoldUndo(true); }}
          onPointerLeave={() => { if (!document.activeElement?.closest('.v2-toast')) setHoldUndo(false); }}
        >
          {toast.focusSessionId && toast.focusSessionId === snapshot.focusSessions.at(-1)?.id && (
            <NepMascot key={toast.focusSessionId} pose="celebrate" />
          )}
          <span>{toast.message}</span>
          {undoState && (!undoState.replacement || undoState.replacement === snapshot) && (
            <button type="button" onClick={undoLastAction}>
              <ArrowCounterClockwise {...actionIcon} />
              {copy.common.actions.undo}
            </button>
          )}
        </div>
      )}

      <span className="v2-owner-preview-note" aria-hidden="true">
        <Sparkle {...inlineIcon} /> {copy.common.ownerPreview}
      </span>

      {onboardingOpen && (
        <NookOnboarding
          replay={replayingGuide}
          language={snapshot.settings.language}
          onLanguageChange={changeLanguage}
          onComplete={completeOnboarding}
        />
      )}
      </main>
    </NookI18nProvider>
  );
}
