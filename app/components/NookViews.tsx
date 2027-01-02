'use client';

import { Archive } from '@phosphor-icons/react/Archive';
import { ArrowsOut } from '@phosphor-icons/react/ArrowsOut';
import { ArrowCounterClockwise } from '@phosphor-icons/react/ArrowCounterClockwise';
import { ArrowRight } from '@phosphor-icons/react/ArrowRight';
import { CalendarBlank } from '@phosphor-icons/react/CalendarBlank';
import { CalendarDots } from '@phosphor-icons/react/CalendarDots';
import { Check } from '@phosphor-icons/react/Check';
import { CheckCircle } from '@phosphor-icons/react/CheckCircle';
import { Circle } from '@phosphor-icons/react/Circle';
import { Compass } from '@phosphor-icons/react/Compass';
import { Fire } from '@phosphor-icons/react/Fire';
import { Gauge } from '@phosphor-icons/react/Gauge';
import { Leaf } from '@phosphor-icons/react/Leaf';
import { MagnifyingGlass } from '@phosphor-icons/react/MagnifyingGlass';
import { MoonStars } from '@phosphor-icons/react/MoonStars';
import { NotePencil } from '@phosphor-icons/react/NotePencil';
import { Pause } from '@phosphor-icons/react/Pause';
import { Play } from '@phosphor-icons/react/Play';
import { Plus } from '@phosphor-icons/react/Plus';
import { Sparkle } from '@phosphor-icons/react/Sparkle';
import { SunHorizon } from '@phosphor-icons/react/SunHorizon';
import { Timer } from '@phosphor-icons/react/Timer';
import { Trash } from '@phosphor-icons/react/Trash';
import type { Icon } from '@phosphor-icons/react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FocusReset } from './FocusReset';
import { useNookI18n } from '../lib/i18n';
import { actionIcon, inlineIcon, sectionIcon } from '../lib/ui-icons';
import type { Language, NookCopy } from '../lib/i18n';
import { CapacityField, DialogFrame } from './NookChrome';
import { NepMascot } from './NepMascot';
import {
  NOOK_INPUT_LIMITS,
  TASK_MINUTES_INPUT,
  currentHabitStreak,
  meaningfulMarkdown,
  noteArchiveDays,
  deriveTaskHistorySuggestions,
} from '../lib/nook-state';
import type {
  DailyRecord,
  FocusSession,
  FocusTimer,
  Habit,
  HabitLog,
  NoteEntry,
  Tab,
  Task,
  TaskLane,
} from '../lib/nook-state';

const TASK_LANE_IDS = ['anchor', 'support', 'optional'] as const satisfies readonly TaskLane[];

export function focusProfiles(copy: NookCopy) {
  const names = copy.premium.profiles;
  return [
    { label: names.reset, minutes: 15 },
    { label: names.steady, minutes: 25 },
    { label: names.deep, minutes: 50 },
    { label: names.immersion, minutes: 90 },
  ];
}
const COMPASS_MINIMUM_DAYS = 3;

const VIEW_TERMS = {
  en: {
    checklist: { one: 'checklist item', other: 'checklist items' },
    daily: 'Daily',
    habit: 'Habit',
    minimumMissing: 'Minimum version not set',
    open: { one: 'open', other: 'open', zero: 'open' },
  },
  vi: {
    checklist: { one: 'mục danh sách', other: 'mục danh sách' },
    daily: 'Hằng ngày',
    habit: 'Thói quen',
    minimumMissing: 'Chưa đặt mức tối thiểu',
    open: { one: 'còn lại', other: 'còn lại', zero: 'còn lại' },
  },
} as const satisfies Record<Language, {
  checklist: { one: string; other: string };
  daily: string;
  habit: string;
  minimumMissing: string;
  open: { one: string; other: string; zero: string };
}>;

export type NoteTemplateId = 'morning-plan' | 'close-day' | 'weekly-reflection';

export interface NewTaskInput {
  title: string;
  category: string;
  minutes: number;
  lane: TaskLane;
}

export interface NewHabitInput {
  label: string;
  minimum: string;
}

export interface PremiumPreviewProps {
  children: ReactNode;
  className?: string;
  description?: string;
  title?: string;
}

export interface HomeViewProps {
  dailyRecords: readonly DailyRecord[];
  dayKey: string;
  focusSessions: readonly FocusSession[];
  guideNextMove?: boolean;
  habitLogs: readonly HabitLog[];
  habits: readonly Habit[];
  notes: readonly NoteEntry[];
  onCloseDay: () => void;
  onFocusTask?: (taskId: string) => void;
  onNavigate: (tab: Tab, targetId?: string) => void;
  onOpenTodayNote: () => void;
  onOpenMorningPlan: () => void;
  tasks: readonly Task[];
}

export interface TodayViewProps {
  dailyRecord?: DailyRecord;
  dayKey: string;
  guideAnchor?: boolean;
  onAddTask: (task: NewTaskInput) => void;
  onChangeTaskLane: (taskId: string, lane: TaskLane) => void;
  onDeleteTask: (taskId: string) => void;
  onFocusTask?: (taskId: string) => void;
  onRepeatTask: (sourceTaskId: string) => void;
  onSetCapacity: (minutes: number) => void;
  onToggleTask: (taskId: string) => void;
  tasks: readonly Task[];
}

export interface HabitsViewProps {
  dayKey: string;
  habitLogs: readonly HabitLog[];
  habits: readonly Habit[];
  onAddHabit: (habit: NewHabitInput) => void;
  onToggleToday: (habitId: string, nextValue: number) => void;
}

export interface FocusViewProps {
  distractionDraft: string;
  onChangeDraft: (text: string) => void;
  saveLabel: string;
  lastSessionId: string | null;
  captureReview: ReactNode;
  dayKey: string;
  dayClosed: boolean;
  onAddDistraction: (distraction: string) => void;
  onChangeIntention: (intention: string) => void;
  onChangeSessionNote: (note: string) => void;
  onCompleteTimer: () => void;
  onRemoveDistraction?: (index: number) => void;
  onResetTimer: () => void;
  onEnterFocus: (source: HTMLElement | null) => void;
  onSetPreset: (minutes: number) => void;
  onToggleTimer: () => void;
  sessions: readonly FocusSession[];
  timer: FocusTimer;
}

export interface NotesViewProps {
  todayKey: string;
  saveLabel: string;
  dailyRecords: readonly DailyRecord[];
  saveError?: string;
  notes: readonly NoteEntry[];
  onApplyTemplate: (dayKey: string, templateId: NoteTemplateId) => number | null;
  onChangeContent: (dayKey: string, content: string) => void;
  onSelectDay: (dayKey: string) => void;
  selectedDayKey: string;
}

type DayArcState = 'complete' | 'current' | 'waiting';

function parseDayKey(dayKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function toDayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function lastSevenDayKeys(dayKey: string) {
  const end = parseDayKey(dayKey);
  if (!end) return [dayKey];

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(end);
    date.setDate(end.getDate() - (6 - index));
    return toDayKey(date);
  });
}

function formatTimer(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, '0');
  const seconds = (safeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function countWords(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function logValueFor(habitLogs: readonly HabitLog[], habitId: string, dayKey: string) {
  return habitLogs.reduce((value, log) => (
    log.habitId === habitId && log.dayKey === dayKey ? Math.max(value, log.value) : value
  ), 0);
}

function taskLaneCopy(copy: NookCopy, lane: TaskLane) {
  return copy.today.lanes[lane] ?? {
    label: copy.today.lanes.fallback,
    description: '',
  };
}

const HABIT_TREE_FRUITS = [
  { cx: 94, cy: 154, tone: 'lime' },
  { cx: 205, cy: 158, tone: 'lavender' },
  { cx: 62, cy: 116, tone: 'peach' },
  { cx: 228, cy: 116, tone: 'neutral' },
  { cx: 86, cy: 77, tone: 'lavender' },
  { cx: 194, cy: 73, tone: 'peach' },
  { cx: 140, cy: 45, tone: 'lime' },
] as const;

interface HabitRhythmTreeProps {
  actionLabel: string;
  checkedToday: boolean;
  habitLabel: string;
  onToggle: () => void;
  streak: number;
  streakLabel: string;
}

function HabitRhythmTree({
  actionLabel,
  checkedToday,
  habitLabel,
  onToggle,
  streak,
  streakLabel,
}: HabitRhythmTreeProps) {
  const { copy } = useNookI18n();
  const fruitCount = Math.min(HABIT_TREE_FRUITS.length, Math.max(0, streak));
  const complete = fruitCount === HABIT_TREE_FRUITS.length;

  return (
    <li className="v3-rhythm-tree" data-complete={complete ? 'true' : 'false'}>
      <button
        type="button"
        className="v3-rhythm-tree__button"
        onClick={onToggle}
        aria-label={`${actionLabel}. ${streakLabel}`}
        aria-pressed={checkedToday}
      >
        <span className="v3-rhythm-tree__visual" aria-hidden="true">
          <svg viewBox="0 0 280 270" focusable="false">
            <path
              className="v3-rhythm-tree__canopy"
              d="M138 26C160 5 191 13 200 42C230 33 257 52 256 81C279 94 278 125 260 141C270 169 249 192 221 190C206 211 178 211 158 196C139 212 110 208 96 189C68 200 42 183 43 159C17 147 15 116 35 99C27 72 49 50 77 54C85 28 114 15 138 26Z"
            />
            <path className="v3-rhythm-tree__branch" d="M132 190C119 157 94 137 69 128" />
            <path className="v3-rhythm-tree__branch" d="M145 191C157 157 178 134 207 116" />
            <path
              className="v3-rhythm-tree__trunk"
              d="M107 251C123 226 128 203 118 176C124 164 136 164 142 178L146 189C163 181 178 168 191 154L204 168C187 186 168 200 151 208C147 222 152 238 160 251Z"
            />
            <path className="v3-rhythm-tree__leaf" d="M144 70C151 57 162 53 174 55C171 68 161 76 148 77Z" />
            <path className="v3-rhythm-tree__leaf" d="M54 108C66 100 79 102 88 111C77 120 64 120 54 108Z" />
            <path className="v3-rhythm-tree__leaf" d="M109 145C116 132 128 127 140 131C136 144 126 151 113 152Z" />
            {HABIT_TREE_FRUITS.map((fruit, index) => (
              <circle
                key={`${fruit.cx}-${fruit.cy}`}
                className={`v3-rhythm-tree__fruit v3-rhythm-tree__fruit--${fruit.tone}`}
                cx={fruit.cx}
                cy={fruit.cy}
                r="16.5"
                data-visible={index < fruitCount ? 'true' : 'false'}
              />
            ))}
          </svg>
          <span className="v3-rhythm-tree__flame">
            <Fire size={18} weight="fill" />
          </span>
        </span>
        <span className="v3-rhythm-tree__copy">
          <strong>{habitLabel}</strong>
          <span>{streakLabel}</span>
          <span className="nook-check-state">{checkedToday && <Check {...inlineIcon} />}
            {checkedToday ? copy.habits.marked : copy.habits.mark}
          </span>
        </span>
      </button>
    </li>
  );
}

export function PremiumPreview({ children, className = '', description, title }: PremiumPreviewProps) {
  const { copy } = useNookI18n();

  return (
    <section
      className={`v2-premium-preview ${className}`.trim()}
      aria-label={copy.premium.sectionLabel(title)}
    >
      <div className="v2-premium-preview__header">
        <span className="v2-premium-preview__badge">
          <Sparkle {...inlineIcon} />
          {copy.common.premiumPreview}
        </span>
        {title && <h2 className="v2-premium-preview__title">{title}</h2>}
        {description && <p className="v2-premium-preview__description">{description}</p>}
      </div>
      <div className="v2-premium-preview__content">{children}</div>
    </section>
  );
}

// Reorder the actual sections so Tab and screen-reader order follow the layout.
const shortHome = '(max-width: 980px) and (max-height: 800px), (min-width: 721px) and (max-width: 980px) and (max-height: 960px)';
const narrowHome = '(max-width: 720px)';

function subscribeHomeLayout(update: () => void) {
  const queries = [shortHome, narrowHome].map((query) => window.matchMedia(query));
  queries.forEach((query) => query.addEventListener('change', update));
  return () => queries.forEach((query) => query.removeEventListener('change', update));
}

function homeLayout() {
  if (window.matchMedia(shortHome).matches) return 'short';
  return window.matchMedia(narrowHome).matches ? 'narrow' : 'regular';
}

export function HomeView({
  dailyRecords,
  dayKey,
  focusSessions,
  guideNextMove = false,
  habitLogs,
  habits,
  notes,
  onCloseDay,
  onFocusTask,
  onNavigate,
  onOpenTodayNote,
  onOpenMorningPlan,
  tasks,
}: HomeViewProps) {
  const { copy, formatDayKey, formatMinutes, formatNumber, formatSessionMinutes } = useNookI18n();
  const [weekOpen, setWeekOpen] = useState(false);
  const weekTrigger = useRef<HTMLButtonElement>(null);
  const weekTitle = useRef<HTMLHeadingElement>(null);
  function toggleWeek() {
    setWeekOpen(!weekOpen);
    requestAnimationFrame(() => {
      const target = weekOpen ? weekTrigger.current : weekTitle.current;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: weekOpen ? 'nearest' : 'start' });
    });
  }
  const nextMoveActionRef = useRef<HTMLButtonElement>(null);
  const layout = useSyncExternalStore(subscribeHomeLayout, homeLayout, () => 'regular');
  const [expandedTitle, setExpandedTitle] = useState<string | null>(null);
  const todayTasks = tasks.filter((task) => task.dayKey === dayKey);
  const pendingTasks = todayTasks.filter((task) => !task.done);
  const pendingAnchor = pendingTasks.find((task) => task.lane === ('anchor' as TaskLane));
  const todayRecord = dailyRecords.find((record) => record.dayKey === dayKey);
  const activeHabits = habits.filter((habit) => !habit.archivedAt);
  const todayFocusMinutes = focusSessions
    .filter((session) => session.dayKey === dayKey)
    .reduce((total, session) => total + Math.max(0, session.actualMinutes), 0);
  const habitsCheckedToday = activeHabits.filter((habit) => logValueFor(habitLogs, habit.id, dayKey) > 0).length;
  const hasOpenedDay = Boolean(todayRecord?.openedAt);
  const hasMorningPlan = hasOpenedDay || todayTasks.length > 0;
  const hasShapedDay = todayTasks.some((task) => task.lane === ('anchor' as TaskLane));
  const hasReflection = Boolean(todayRecord?.closedAt);
  const [closedOnEntry] = useState(todayRecord?.closedAt);
  const homePose = hasReflection ? 'sleep' : todayTasks.length ? 'edge' : 'float';

  useEffect(() => {
    if (!guideNextMove) return;
    const frame = window.requestAnimationFrame(() => {
      const button = nextMoveActionRef.current;
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [guideNextMove]);

  const arcFacts = [
    {
      id: 'plan',
      label: copy.home.arc.stages.shape,
      actionLabel: copy.home.arc.actions.shape,
      action: () => onNavigate('today' as Tab),
      complete: hasShapedDay,
      detail: hasShapedDay
        ? copy.home.arc.tasksPlaced(todayTasks.length)
        : hasOpenedDay
          ? copy.home.arc.noAnchor
          : copy.home.arc.noPlan,
    },
    {
      id: 'focus',
      label: copy.home.arc.stages.focus,
      actionLabel: copy.home.arc.actions.focus,
      action: () => {
        if (pendingAnchor && onFocusTask) onFocusTask(pendingAnchor.id);
        else onNavigate('focus' as Tab);
      },
      complete: todayFocusMinutes > 0,
      detail: todayFocusMinutes > 0
        ? copy.home.arc.focusRecorded(formatSessionMinutes(todayFocusMinutes))
        : copy.home.arc.noSession,
    },
    {
      id: 'tend',
      label: copy.home.arc.stages.tend,
      actionLabel: copy.home.arc.actions.tend,
      action: () => onNavigate('habits' as Tab),
      complete: habitsCheckedToday > 0,
      detail: activeHabits.length
        ? copy.home.arc.habitsChecked(habitsCheckedToday, activeHabits.length)
        : copy.home.arc.noHabits,
    },
    {
      id: 'close',
      label: copy.home.arc.stages.close,
      actionLabel: hasReflection ? copy.home.arc.actions.closed : copy.home.arc.actions.close,
      action: hasReflection ? onOpenTodayNote : onCloseDay,
      complete: hasReflection,
      detail: todayRecord?.closedAt ? copy.home.dayClosed : copy.home.arc.noClosingNote,
    },
  ];
  const firstOpenStage = arcFacts.findIndex((stage) => !stage.complete);
  const arcStages = arcFacts.map((stage, index) => ({
    ...stage,
    state: (stage.complete ? 'complete' : !hasReflection && index === firstOpenStage ? 'current' : 'waiting') as DayArcState,
  }));

  let quietMoveTitle = copy.home.quietMove.readyToCloseTitle;
  let quietMoveDetail = copy.home.quietMove.readyToCloseDetail;
  let quietMoveAction = copy.home.quietMove.closeAction;
  let handleQuietMove = onCloseDay;

  if (todayRecord?.closedAt) {
    quietMoveTitle = copy.home.quietMove.closedTitle;
    quietMoveDetail = copy.home.quietMove.closedDetail;
    quietMoveAction = copy.home.quietMove.openNoteAction;
    handleQuietMove = onOpenTodayNote;
  } else if (!hasMorningPlan) {
    quietMoveTitle = copy.home.quietMove.shapeTitle;
    quietMoveDetail = copy.home.quietMove.shapeDetail;
    quietMoveAction = copy.home.quietMove.morningPlanAction;
    handleQuietMove = onOpenMorningPlan;
  } else if (!pendingAnchor && todayTasks.length === 0) {
    quietMoveTitle = copy.home.quietMove.chooseAnchorTitle;
    quietMoveDetail = copy.home.quietMove.chooseAnchorDetail;
    quietMoveAction = copy.home.quietMove.addAnchorAction;
    handleQuietMove = () => onNavigate('today' as Tab);
  } else if (pendingAnchor) {
    quietMoveTitle = pendingAnchor.title;
    quietMoveDetail = pendingAnchor.category.trim()
      ? copy.home.quietMove.anchorDetail(
        pendingAnchor.category,
        formatMinutes(pendingAnchor.minutes),
      )
      : copy.home.quietMove.anchorDetailWithoutCategory(formatMinutes(pendingAnchor.minutes));
    quietMoveAction = copy.home.quietMove.focusAnchorAction;
    handleQuietMove = () => {
      if (onFocusTask) onFocusTask(pendingAnchor.id);
      else onNavigate('focus' as Tab);
    };
  } else if (pendingTasks.length) {
    quietMoveTitle = copy.home.quietMove.chooseTaskTitle;
    quietMoveDetail = copy.home.quietMove.remainingTasks(pendingTasks.length);
    quietMoveAction = copy.home.quietMove.reviewTodayAction;
    handleQuietMove = () => onNavigate('today' as Tab);
  } else if (habitsCheckedToday < activeHabits.length) {
    quietMoveTitle = copy.home.quietMove.tendTitle;
    quietMoveDetail = copy.home.quietMove.tendDetail;
    quietMoveAction = copy.home.quietMove.openHabitsAction;
    handleQuietMove = () => onNavigate('habits' as Tab);
  }

  const weekKeys = lastSevenDayKeys(dayKey);
  const weekKeySet = new Set(weekKeys);
  const observedDays = new Set<string>();
  tasks.forEach((task) => weekKeySet.has(task.dayKey) && observedDays.add(task.dayKey));
  dailyRecords.forEach((record) => {
    const hasRecordedState = Boolean(
      record.openedAt
      || record.closedAt
      || record.closingNote.trim()
      || record.energy
      || record.closingEnergy,
    );
    if (weekKeySet.has(record.dayKey) && hasRecordedState) observedDays.add(record.dayKey);
  });
  focusSessions.forEach((session) => weekKeySet.has(session.dayKey) && observedDays.add(session.dayKey));
  habitLogs.forEach((log) => weekKeySet.has(log.dayKey) && log.value > 0 && observedDays.add(log.dayKey));
  notes.forEach((note) => weekKeySet.has(note.dayKey) && meaningfulMarkdown(note.content) && observedDays.add(note.dayKey));

  const doneThisWeek = tasks.filter((task) => weekKeySet.has(task.dayKey) && task.done);
  const weeklyFocusMinutes = focusSessions
    .filter((session) => weekKeySet.has(session.dayKey))
    .reduce((total, session) => total + Math.max(0, session.actualMinutes), 0);
  const weeklyHabitChecks = habitLogs.filter((log) => weekKeySet.has(log.dayKey) && log.value > 0).length;
  const weeklyNoteDays = new Set([
    ...notes.filter((note) => weekKeySet.has(note.dayKey) && meaningfulMarkdown(note.content)).map((note) => note.dayKey),
    ...dailyRecords.filter((record) => weekKeySet.has(record.dayKey) && record.closingNote.trim()).map((record) => record.dayKey),
  ]).size;
  const daysStillNeeded = Math.max(0, COMPASS_MINIMUM_DAYS - observedDays.size);
  const range = `${formatDayKey(weekKeys[0], 'compact')} – ${formatDayKey(dayKey, 'compact')}`;
  const readyToClose = !hasReflection && todayTasks.length > 0 && !pendingTasks.length
    && habitsCheckedToday === activeHabits.length;
  const foldTitle = quietMoveTitle.length > 72;
  const expanded = expandedTitle === quietMoveTitle;
  const moveFirst = layout === 'short' || (layout === 'narrow' && foldTitle);
  const nextMove = (
    <section
      key="next-move"
      className="v2-quiet-move"
      aria-labelledby="v2-quiet-move-title"
      data-nep={homePose}
      data-guided={guideNextMove && pendingAnchor ? 'true' : undefined}
    >
      <span className="v2-quiet-move__glow" aria-hidden="true" />
      {homePose === 'edge' && <NepMascot pose="edge" wakeDay={dayKey} />}
      {homePose === 'sleep' && <NepMascot pose="sleep" asleep={closedOnEntry === todayRecord?.closedAt} />}
      <div className="v2-quiet-move__icon" aria-hidden={homePose !== 'float'}>
        {homePose === 'float' ? <NepMascot pose="float" wakeDay={dayKey} /> : <ArrowRight {...sectionIcon} />}
      </div>
      <p className="v2-quiet-move__label">{copy.home.quietMove.label}</p>
      <h2 id="v2-quiet-move-title" className="v2-quiet-move__title" data-folded={foldTitle && !expanded || undefined}>{quietMoveTitle}</h2>
      {foldTitle && (
        <button className="v2-quiet-move__toggle" type="button" aria-expanded={expanded}
          aria-controls="v2-quiet-move-title" onClick={() => setExpandedTitle(expanded ? null : quietMoveTitle)}>
          {expanded ? copy.home.collapseTask : copy.home.expandTask}
        </button>
      )}
      <p className="v2-quiet-move__description">{quietMoveDetail}</p>
      {guideNextMove && pendingAnchor && (
        <p className="v3-activation-cue" role="status">{copy.home.quietMove.anchorReady}</p>
      )}
      <button
        ref={nextMoveActionRef}
        id="nook-next-move-action"
        type="button"
        className="v2-button v2-button--focus"
        onClick={handleQuietMove}
      >
        {quietMoveAction}
        {readyToClose ? <Check {...actionIcon} /> : <ArrowRight {...actionIcon} />}
      </button>
    </section>
  );

  return (
    <div className="v2-view v2-home-view" data-ready-to-close={readyToClose || undefined}
      data-move-first={moveFirst || undefined}>
      <header className="v2-view-header v2-home-view__header">
        <div className="v2-view-header__copy">
          <p className="v2-view-header__date">{formatDayKey(dayKey)}</p>
          <h1 className="v2-view-header__title">{copy.home.title}</h1>
          <p className="v2-view-header__description">{copy.home.description}</p>
        </div>
        <div className="v2-home-view__ritual-actions" aria-label={copy.home.dailyRituals}>
          <button type="button" className="v2-button v2-button--secondary" onClick={onOpenMorningPlan}>
            <CalendarBlank {...actionIcon} />
            {todayRecord?.openedAt ? copy.home.reviewMorningPlan : copy.home.morningPlan}
          </button>
          <button
            type="button"
            className={hasMorningPlan && !readyToClose && !hasReflection ? 'v2-button v2-button--primary' : 'v2-button v2-button--quiet'}
            onClick={onCloseDay}
            aria-haspopup="dialog"
          >
            {hasReflection ? <NotePencil {...actionIcon} /> : <Check {...actionIcon} />}
            {hasReflection ? copy.dialogs.closeDay.edit : copy.home.closeDay}
          </button>
        </div>
      </header>

      <div className="v2-home-view__primary-grid">
        {moveFirst && nextMove}
        <section className="v2-day-arc" aria-labelledby="v2-day-arc-title">
          <div className="v2-section-heading">
            <div>
              <h2 id="v2-day-arc-title" className="v2-section-heading__title">{copy.home.arc.title}</h2>
              <p className="v2-section-heading__description">{copy.home.arc.description}</p>
            </div>
            <span className="v2-measure">
              {formatNumber(arcFacts.filter((stage) => stage.complete).length)} / {formatNumber(arcFacts.length)}
            </span>
          </div>
          <progress
            className="v2-day-arc__progress"
            max={arcFacts.length}
            value={arcFacts.filter((stage) => stage.complete).length}
            aria-label={copy.home.arc.progressLabel}
          />
          <ol className="v2-day-arc__steps">
            {arcStages.map((stage) => (
              <li key={stage.id} className="v2-day-arc__item">
                <button
                  type="button"
                  className="v2-day-arc__step"
                  data-stage={stage.id}
                  data-state={stage.state}
                  aria-current={stage.state === 'current' ? 'step' : undefined}
                  aria-labelledby={`arc-${stage.id}-label`}
                  aria-describedby={`arc-${stage.id}-detail`}
                  onClick={stage.action}
                >
                  <span className="v2-day-arc__marker" aria-hidden="true">
                    {stage.complete ? <Check {...actionIcon} /> : <Circle {...inlineIcon} />}
                  </span>
                  <span className="v2-day-arc__step-copy">
                    <span className="v2-day-arc__step-title">
                      <strong id={`arc-${stage.id}-label`}>{stage.label}</strong>
                      <ArrowRight className="v2-day-arc__step-arrow" {...inlineIcon} />
                    </span>
                    <span id={`arc-${stage.id}-detail`}>
                      {stage.complete && <span className="v2-sr-only">{copy.home.arc.complete} </span>}
                      {stage.detail}
                      <span className="v2-sr-only"> {stage.actionLabel}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        {!moveFirst && nextMove}
      </div>

      <PremiumPreview className="v2-weekly-compass" title={copy.home.compass.title}>
        <div className="v2-weekly-compass__summary">
          <span><Compass {...inlineIcon} />{range}</span>
          {daysStillNeeded > 0 ? (
            <span role="status">
              {copy.home.compass.recordedDays(observedDays.size, COMPASS_MINIMUM_DAYS)}
              {' · '}{copy.home.compass.revealAfter(daysStillNeeded)}
            </span>
          ) : <span>{copy.home.compass.activeDays(observedDays.size)}</span>}
        </div>
        {daysStillNeeded === 0 && (
          <ul className="v2-weekly-compass__measures" aria-label={copy.home.compass.linksLabel}>
            {[
              {
                label: copy.home.compass.tasksCompleted,
                value: formatNumber(doneThisWeek.length),
                actionLabel: weekOpen ? copy.home.compass.hideTasks : copy.home.compass.actions.tasks,
                tab: 'today' as Tab,
              },
              {
                label: copy.home.compass.focusRecorded,
                value: formatSessionMinutes(weeklyFocusMinutes),
                actionLabel: copy.home.compass.actions.focus,
                tab: 'focus' as Tab,
                targetId: 'v2-focus-history-title',
              },
              {
                label: copy.home.compass.habitCheckIns,
                value: formatNumber(weeklyHabitChecks),
                actionLabel: copy.home.compass.actions.habits,
                tab: 'habits' as Tab,
                targetId: 'v2-rhythm-title',
              },
              {
                label: copy.home.compass.noteDays,
                value: formatNumber(weeklyNoteDays),
                actionLabel: copy.home.compass.actions.notes,
                tab: 'notes' as Tab,
                targetId: 'v2-note-archive-title',
              },
            ].map((measure) => (
              <li key={measure.tab}>
                <button
                  type="button"
                  className="v2-weekly-compass__measure"
                  aria-label={`${measure.label} · ${measure.value}. ${measure.actionLabel}`}
                  ref={measure.tab === 'today' ? weekTrigger : undefined}
                  aria-expanded={measure.tab === 'today' ? weekOpen : undefined}
                  aria-controls={measure.tab === 'today' && weekOpen ? 'nook-week-tasks' : undefined}
                  onClick={() => measure.tab === 'today' ? toggleWeek() : onNavigate(measure.tab, measure.targetId)}
                >
                  <span className="v2-weekly-compass__measure-label">
                    {measure.label}
                    <ArrowRight className="v2-weekly-compass__measure-arrow" {...inlineIcon} />
                  </span>
                  <strong className="v2-weekly-compass__measure-value">{measure.value}</strong>
                </button>
              </li>
            ))}
          </ul>
        )}
        {weekOpen && daysStillNeeded === 0 && (
          <section id="nook-week-tasks" className="nook-week-tasks" aria-labelledby="nook-week-tasks-title"
            onKeyDown={(event) => { if (event.key === 'Escape') toggleWeek(); }}>
            <div>
              <h3 tabIndex={-1} ref={weekTitle} id="nook-week-tasks-title">{copy.home.compass.weekTasks}</h3>
              <button type="button" className="nook-text-action" onClick={toggleWeek}>{copy.home.compass.hideTasks}</button>
            </div>
            {doneThisWeek.length ? weekKeys.slice().reverse().map((key) => {
              const group = doneThisWeek.filter((task) => task.dayKey === key);
              if (!group.length) return null;
              return (
                <div key={key} className="nook-week-day">
                  <time dateTime={key}>{formatDayKey(key, 'archive')}</time>
                  <ul>
                    {group.map((task) => (
                      <li key={task.id}><Check {...inlineIcon} /><span>{task.title}</span><span>{formatMinutes(task.minutes)}</span></li>
                    ))}
                  </ul>
                </div>
              );
            }) : <p>{copy.home.compass.noTasks}</p>}
          </section>
        )}
      </PremiumPreview>
    </div>
  );
}

export function TodayView({
  dailyRecord,
  dayKey,
  guideAnchor = false,
  onAddTask,
  onChangeTaskLane,
  onDeleteTask,
  onFocusTask,
  onRepeatTask,
  onSetCapacity,
  onToggleTask,
  tasks,
}: TodayViewProps) {
  const { copy, formatCount, formatDayKey, formatMinutes, language } = useNookI18n();
  const terms = VIEW_TERMS[language];
  const [captureOpen, setCaptureOpen] = useState(guideAnchor);

  const todayTasks = tasks.filter((task) => task.dayKey === dayKey);
  const historySuggestions = useMemo(
    () => deriveTaskHistorySuggestions(tasks, dayKey),
    [dayKey, tasks],
  );
  const plannedMinutes = todayTasks.reduce((total, task) => total + Math.max(0, task.minutes), 0);
  const completedMinutes = todayTasks
    .filter((task) => task.done)
    .reduce((total, task) => total + Math.max(0, task.minutes), 0);
  const capacityMinutes = Math.max(0, dailyRecord?.capacityMinutes ?? 0);
  const overCapacityBy = capacityMinutes ? Math.max(0, plannedMinutes - capacityMinutes) : 0;
  return (
    <div className="v2-view v2-today-view" data-empty={todayTasks.length === 0}>
      <header className="v2-view-header">
        <div className="v2-view-header__copy">
          <p className="v2-view-header__date">{formatDayKey(dayKey)}</p>
          <h1 className="v2-view-header__title">{copy.today.title}</h1>
          <p className="v2-view-header__description">{copy.today.description}</p>
        </div>
        <button type="button" className="v2-button v2-button--secondary nook-add-task" aria-haspopup="dialog"
          onClick={() => setCaptureOpen(true)}>
          <Plus {...actionIcon} />{copy.today.capture.addTask}
        </button>
      </header>

      <section className="v2-capacity" aria-labelledby="v2-capacity-title">
        <div className="v2-capacity__copy">
          <Gauge {...sectionIcon} />
          <div>
            <h2 id="v2-capacity-title" className="v2-capacity__title">{copy.today.capacity.title}</h2>
            <p className="v2-capacity__status" role="status">
              {capacityMinutes > 0 && plannedMinutes > 0 && (
                <strong>{plannedMinutes} / {capacityMinutes} {copy.common.units.minuteShort} · </strong>
              )}
              {!capacityMinutes && copy.today.unset}
              {capacityMinutes > 0 && overCapacityBy === 0
                && copy.today.capacity.fits(Math.max(0, capacityMinutes - plannedMinutes))}
              {overCapacityBy > 0 && copy.today.capacity.over(overCapacityBy)}
            </p>
            {overCapacityBy > 0 && (
              <button type="button" className="nook-text-action" onClick={() => {
                const preview = document.getElementById('nook-replan');
                preview?.focus({ preventScroll: true });
                preview?.scrollIntoView({ block: 'center' });
              }}>{copy.today.preview}</button>
            )}
          </div>
        </div>
        <CapacityField value={capacityMinutes} onChange={onSetCapacity} />
        {capacityMinutes > 0 && (
          <div className="nook-time-track" data-over={overCapacityBy > 0}>
            <progress className="v2-capacity__progress"
              max={Math.max(capacityMinutes, plannedMinutes)}
              value={Math.min(plannedMinutes, capacityMinutes)}
              aria-label={copy.today.capacity.plannedAvailable(formatMinutes(plannedMinutes), formatMinutes(capacityMinutes))}
            />
            {overCapacityBy > 0 && (
              <span aria-hidden="true" style={{ width: `${100 * overCapacityBy / plannedMinutes}%` }} />
            )}
          </div>
        )}
        <p className="v2-capacity__completed" id="v2-today-completed" tabIndex={-1}>{copy.today.capacity.completed(formatMinutes(completedMinutes))}</p>
      </section>

      <div className="v2-task-lanes">
        {TASK_LANE_IDS.map((lane, laneIndex) => {
          const laneCopy = taskLaneCopy(copy, lane);
          const laneTasks = todayTasks.filter((task) => task.lane === lane);
          const laneHistory = historySuggestions.filter((task) => task.lane === lane);
          const unfinishedCount = laneTasks.filter((task) => !task.done).length;

          return (
            <section key={lane} className="v2-task-lane" data-lane={lane} aria-labelledby={`v2-lane-${lane}`}>
              <div className="v2-task-lane__heading">
                <div>
                  <div className="v2-task-lane__title-row">
                    <span className="v2-task-lane__number" aria-hidden="true">
                      {String(laneIndex + 1).padStart(2, '0')}
                    </span>
                    <h2 id={`v2-lane-${lane}`}>{laneCopy.label}</h2>
                  </div>
                  <p>{laneCopy.description}</p>
                </div>
                {todayTasks.length > 0 && <span className="v2-measure">{formatCount(unfinishedCount, terms.open)}</span>}
              </div>

              <div className="v2-task-lane__content">
                {laneTasks.length ? (
                  <ul className="v2-task-list">
                    {laneTasks.map((task) => (
                      <li key={task.id} className="v2-task-row" data-complete={task.done ? 'true' : 'false'}>
                        <button
                          type="button"
                          className="v2-icon-button v2-task-row__toggle"
                          onClick={() => onToggleTask(task.id)}
                          aria-label={task.done
                            ? copy.today.taskA11y.markIncomplete(task.title)
                            : copy.today.taskA11y.complete(task.title)}
                          aria-pressed={task.done}
                        >
                          {task.done
                            ? <Check {...actionIcon} />
                            : <Circle {...actionIcon} />}
                        </button>
                        <div className="v2-task-row__body">
                          <p className="v2-task-row__title">{task.title}</p>
                          <p className="v2-task-row__meta">
                            {task.category && `${task.category} · `}{formatMinutes(task.minutes)}
                            {task.checklist.length > 0 && ` · ${formatCount(task.checklist.length, terms.checklist)}`}
                          </p>
                        </div>
                        <label className="v2-task-row__lane-control">
                          <span className="v2-visually-hidden">
                            {copy.today.taskA11y.lane(task.title, taskLaneCopy(copy, task.lane).label)}
                          </span>
                          <select
                            className="v2-field v2-field--compact"
                            value={task.lane}
                            onChange={(event) => onChangeTaskLane(task.id, event.target.value as TaskLane)}
                            aria-label={copy.today.taskA11y.lane(task.title, taskLaneCopy(copy, task.lane).label)}
                          >
                            {TASK_LANE_IDS.map((option) => (
                              <option key={option} value={option}>{taskLaneCopy(copy, option).label}</option>
                            ))}
                          </select>
                        </label>
                        {onFocusTask && !task.done && (
                          <button
                            type="button"
                            className="v2-icon-button"
                            onClick={() => onFocusTask(task.id)}
                            aria-label={copy.today.taskA11y.focus(task.title)}
                          >
                            <Play {...actionIcon} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="v2-icon-button v2-icon-button--danger"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={copy.today.taskA11y.delete(task.title)}
                        >
                          <Trash {...actionIcon} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  todayTasks.length > 0 && <p className="v2-empty-state">{copy.today.emptyLane}</p>
                )}

                {laneHistory.length > 0 && (
                  <details className="v3-task-history">
                    <summary className="v3-task-history__heading">
                      <strong>{copy.today.history.title} ({laneHistory.length})</strong>
                      {todayTasks.length > 0 && <span>{copy.today.history.description}</span>}
                    </summary>
                    <ul className="v3-task-history__list">
                      {laneHistory.map((task) => {
                        const historyMeta = [
                          task.category,
                          formatMinutes(task.minutes),
                          formatDayKey(task.lastUsedDayKey, 'weekdayShort'),
                        ].filter(Boolean).join(' · ');
                        const laneLabel = taskLaneCopy(copy, task.placedLane ?? task.lane).label;

                        return (
                          <li key={task.sourceTaskId}>
                            <button
                              type="button"
                              className="v3-task-history__button"
                              data-placed={task.alreadyPlaced ? 'true' : 'false'}
                              aria-disabled={task.alreadyPlaced}
                              aria-label={task.alreadyPlaced
                                ? copy.today.history.addedA11y(task.title, laneLabel)
                                : copy.today.history.addA11y(task.title, laneLabel)}
                              onClick={() => {
                                if (!task.alreadyPlaced) onRepeatTask(task.sourceTaskId);
                              }}
                            >
                              <ArrowCounterClockwise {...actionIcon} />
                              <span className="v3-task-history__body">
                                <strong>{task.title}</strong>
                                <small>{historyMeta}{task.placedLane && task.placedLane !== task.lane && ` · ${laneLabel}`}</small>
                              </span>
                              <span className="v3-task-history__action">
                                {task.alreadyPlaced
                                  ? copy.today.history.addedToday
                                  : copy.today.history.addAgain}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <div className="v3-today-add-entry">
        <button
          id="v3-add-task-trigger"
          type="button"
          className="v2-button v2-button--primary"
          onClick={() => setCaptureOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={captureOpen}
        >
          <Plus {...actionIcon} />
          {copy.today.capture.addTask}
        </button>
      </div>

      <TaskCaptureDialog open={captureOpen} todayTasks={todayTasks} guideAnchor={guideAnchor}
        onAddTask={onAddTask} closeCapture={() => setCaptureOpen(false)} />
    </div>
  );
}

export function TaskCaptureDialog({ open, todayTasks, guideAnchor, onAddTask, closeCapture }: {
  open: boolean;
  todayTasks: readonly Task[];
  guideAnchor?: boolean;
  onAddTask: TodayViewProps['onAddTask'];
  closeCapture: () => void;
}) {
  const { copy } = useNookI18n();
  const titleId = useId();
  const categoryId = useId();
  const minutesId = useId();
  const laneId = useId();
  const firstAnchorId = useId();
  const captureTitleId = useId();
  const captureDescriptionId = useId();
  const taskTitleRef = useRef<HTMLInputElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);
  const [minutesTouched, setMinutesTouched] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState('');
  const [taskMinutes, setTaskMinutes] = useState(String(TASK_MINUTES_INPUT.defaultValue));
  const [taskLane, setTaskLane] = useState<TaskLane>('anchor' as TaskLane);
  const displaced = taskLane === 'anchor' ? todayTasks.find((task) => task.lane === 'anchor' && !task.done) : undefined;
  const minutes = Number(taskMinutes);
  const { minimum, maximum, step } = TASK_MINUTES_INPUT;
  const validMinutes = minutes >= minimum && minutes <= maximum && minutes % step === 0;
  const lower = Math.floor(minutes / step) * step;
  const minutesError = minutesTouched && !validMinutes;

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    if (!validMinutes) {
      setMinutesTouched(true);
      minutesRef.current?.focus();
      return;
    }

    const input = {
      title,
      category: taskCategory.trim(),
      minutes,
      lane: taskLane,
    } satisfies NewTaskInput;
    setTaskTitle('');
    setMinutesTouched(false);
    setTaskMinutes(String(TASK_MINUTES_INPUT.defaultValue));
    closeCapture();
    onAddTask(input);
  }

  return (
    <DialogFrame
      open={open}
      titleId={captureTitleId}
      descriptionId={todayTasks.length === 0 ? firstAnchorId : captureDescriptionId}
      closeLabel={copy.today.capture.closeLabel}
      className="v3-task-dialog"
      initialFocusRef={taskTitleRef}
      onClose={closeCapture}
    >
      <form
        className="v3-task-dialog__form"
        onSubmit={submitTask}
        noValidate
        data-first-use={todayTasks.length === 0 ? 'true' : undefined}
        data-guided={guideAnchor ? 'true' : undefined}
      >
        <div className="v2-dialog-heading">
          <h2 id={captureTitleId} className="v2-dialog-title">
            {todayTasks.length === 0 ? copy.today.firstAnchor.title : copy.today.capture.title}
          </h2>
          <p
            id={todayTasks.length === 0 ? firstAnchorId : captureDescriptionId}
            className="v2-dialog-description"
          >
            {guideAnchor && todayTasks.length === 0
              ? copy.messages.morningNextAnchor
              : todayTasks.length === 0
              ? copy.today.firstAnchor.description
              : copy.today.capture.description}
          </p>
        </div>

        {todayTasks.length === 0 && (
          <p className="v3-anchor-guide__lane-key">{copy.today.firstAnchor.laneGuide}</p>
        )}

        <div className="v3-task-dialog__fields">
          <div className="v2-field-group v3-task-dialog__task">
            <label htmlFor={titleId}>{copy.today.capture.task}</label>
            <input
              ref={taskTitleRef}
              id={titleId}
              className="v2-field"
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              maxLength={NOOK_INPUT_LIMITS.taskTitle}
              placeholder={copy.today.capture.taskPlaceholder}
              autoComplete="off"
            />
          </div>
          <div className="v2-field-group">
            <label htmlFor={categoryId}>{copy.today.capture.category} · {copy.today.optional}</label>
            <input
              id={categoryId}
              className="v2-field"
              value={taskCategory}
              onChange={(event) => setTaskCategory(event.target.value)}
              maxLength={NOOK_INPUT_LIMITS.taskCategory}
              placeholder={copy.today.capture.categoryPlaceholder}
              autoComplete="off"
            />
          </div>
          <div className="v2-field-group">
            <label htmlFor={minutesId}>{copy.today.capture.minutes}</label>
            <input
              id={minutesId}
              ref={minutesRef}
              className="v2-field"
              type="number"
              min={TASK_MINUTES_INPUT.minimum}
              max={TASK_MINUTES_INPUT.maximum}
              step={TASK_MINUTES_INPUT.step}
              inputMode="numeric"
              value={taskMinutes}
              required
              aria-invalid={minutesError}
              aria-describedby={`${minutesId}-hint`}
              onBlur={() => setMinutesTouched(true)}
              onChange={(event) => setTaskMinutes(event.target.value)}
            />
          </div>
          <p id={`${minutesId}-hint`} className="v2-field-hint v3-minutes-hint" data-error={minutesError} aria-live="polite">
            {minutesError ? copy.today.capture.minutesError : copy.today.capture.minutesHint}
            {minutesError && lower >= minimum && lower + step <= maximum && (
              <> {copy.today.capture.minutesNear(lower, lower + step)}</>
            )}
          </p>
          <div className="v2-field-group">
            <label htmlFor={laneId}>{copy.today.capture.lane}</label>
            <select
              id={laneId}
              className="v2-field"
              value={taskLane}
              onChange={(event) => setTaskLane(event.target.value as TaskLane)}
            >
              {TASK_LANE_IDS.map((lane) => (
                <option key={lane} value={lane}>{taskLaneCopy(copy, lane).label}</option>
              ))}
            </select>
          </div>
        </div>

        {displaced && (
          <p className="nook-anchor-warning" role="status">“{displaced.title}” {copy.today.demote}</p>
        )}
        <div className="v2-dialog-actions">
          <button
            type="button"
            className="v2-button v2-button--secondary"
            onClick={closeCapture}
          >
            {copy.common.actions.cancel}
          </button>
          <button type="submit" className="v2-button v2-button--primary" disabled={!taskTitle.trim()}>
            {copy.today.capture.addTask}
          </button>
        </div>
      </form>
    </DialogFrame>
  );
}

export function RoutineDesigner({ habits, onUpdate, saveLabel }: {
  habits: readonly Habit[];
  onUpdate: (habitId: string, minimum: string) => void;
  saveLabel: string;
}) {
  const { copy } = useNookI18n();
  const routine = copy.premium.routine;
  const active = habits.filter((habit) => !habit.archivedAt);
  const [feedback, setFeedback] = useState<{ id: string; value: string } | null>(null);

  return (
    <PremiumPreview
      className="v2-owner-tool v3-habit-routine"
      title={routine.title}
      description={active.length ? routine.description : routine.empty}
    >
      {active.length > 0 && (
        <div id="nook-routine" className="v2-routine-designer" tabIndex={-1} role="group" aria-label={routine.description}>
          {active.map((habit) => {
            const edited = feedback?.id === habit.id;
            const restored = edited && !feedback.value;
            return (
              <label key={habit.id} className="v2-routine-row">
                <span>{habit.label}</span>
                <input
                  className="v2-field"
                  key={habit.minimum}
                  defaultValue={habit.minimum}
                  maxLength={NOOK_INPUT_LIMITS.habitMinimum}
                  onInput={() => setFeedback(null)}
                  onBlur={(event) => {
                    const field = event.currentTarget;
                    const value = field.value.trim();
                    field.value = value || habit.minimum;
                    if (value === habit.minimum) return;
                    setFeedback({ id: habit.id, value });
                    if (value) onUpdate(habit.id, value);
                  }}
                  aria-label={routine.minimumFor(habit.label)}
                />
                <span className="nook-routine-feedback" role="status">
                  {restored ? copy.habits.required : edited && feedback.value === habit.minimum ? saveLabel : null}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </PremiumPreview>
  );
}

export function HabitsView({
  dayKey,
  habitLogs,
  habits,
  onAddHabit,
  onToggleToday,
}: HabitsViewProps) {
  const { copy, formatDayKey, language } = useNookI18n();
  const terms = VIEW_TERMS[language];
  const habitNameId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const rows = Array.from(list.querySelectorAll<HTMLElement>('.v2-habit-row'));
    // Measure the actual local font and wrapping, including text zoom. Batch
    // reads before applying a full-row capsule to the items that need it.
    function fitHabits() {
      rows.forEach((row) => row.removeAttribute('data-wide'));
      const wide = rows.filter((row) => {
        const button = row.querySelector('button')!;
        const style = getComputedStyle(button);
        const content = Array.from(button.children).reduce((sum, child) => sum + (child as HTMLElement).offsetHeight, 0);
        const required = content + 2 * (parseFloat(style.rowGap) + parseFloat(style.paddingTop));
        return required > button.clientWidth || button.offsetHeight > button.offsetWidth + 1;
      });
      wide.forEach((row) => row.setAttribute('data-wide', 'true'));
    }
    fitHabits();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitHabits);
    });
    observer.observe(list);
    list.querySelectorAll('button, .v2-habit-row__copy, .v2-habit-row__cadence').forEach((node) => observer.observe(node));
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [habits, language]);
  const minimumId = useId();
  const [habitName, setHabitName] = useState('');
  const [minimum, setMinimum] = useState('');
  const activeHabits = habits.filter((habit) => !habit.archivedAt);
  const checkedToday = activeHabits.filter((habit) => logValueFor(habitLogs, habit.id, dayKey) > 0).length;

  function jumpToAdd() {
    const input = document.getElementById(habitNameId);
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: 'center' });
  }

  function submitHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = habitName.trim();
    const minimumVersion = minimum.trim();
    if (!label || !minimumVersion) return;
    onAddHabit({ label, minimum: minimumVersion });
    setHabitName('');
    setMinimum('');
  }

  return (
    <div className="v2-view v2-habits-view">
      <header className="v2-view-header">
        <div className="v2-view-header__copy">
          <p className="v2-view-header__date">{formatDayKey(dayKey)}</p>
          <h1 className="v2-view-header__title">{copy.habits.title}</h1>
          <p className="v2-view-header__description">{copy.habits.description}</p>
        </div>
        <div className="nook-habit-actions">
          <p className="v2-habits-view__today-count" aria-live="polite">
            {copy.habits.checkedToday(checkedToday, activeHabits.length)}
          </p>
          <button type="button" className="v2-button v2-button--secondary nook-add-habit"
            aria-label={copy.habits.add.action} onClick={jumpToAdd}>
            <Plus {...actionIcon} />{copy.common.actions.add}
          </button>
          {activeHabits.length > 0 && (
            <button type="button" className="nook-text-action" onClick={() => {
              const target = document.getElementById('nook-routine');
              target?.focus({ preventScroll: true });
              target?.scrollIntoView({ block: 'start' });
            }}>
              {copy.premium.routine.shortcut}
              <ArrowRight {...inlineIcon} />
            </button>
          )}
        </div>
      </header>

      <div className="v3-habit-field">
        <section className="v2-habit-world" aria-labelledby="v2-habits-today-title">
        <div className="v2-section-heading">
          <div>
            <h2 id="v2-habits-today-title" className="v2-section-heading__title">{copy.habits.minimumTitle}</h2>
            <p className="v2-section-heading__description">{copy.habits.minimumDescription}</p>
          </div>
          <span className="v2-local-label">
            <Leaf {...inlineIcon} /> {copy.common.local}
          </span>
        </div>

        {activeHabits.length ? (
          <ul className="v2-habit-list" ref={listRef}>
            {activeHabits.map((habit) => {
              const todayValue = logValueFor(habitLogs, habit.id, dayKey);
              const isChecked = todayValue > 0;
              return (
                <li key={habit.id} className="v2-habit-row" data-checked={isChecked ? 'true' : 'false'}>
                  <button
                    type="button"
                    id={`habit-${habit.id}`}
                    className="v2-habit-row__toggle"
                    onClick={() => onToggleToday(habit.id, isChecked ? 0 : 1)}
                    aria-pressed={isChecked}
                    aria-label={isChecked
                      ? copy.habits.uncheckToday(habit.label)
                      : copy.habits.checkToday(habit.label)}
                  >
                    <span className="v2-habit-row__mark" aria-hidden="true">
                      {isChecked ? <Check {...actionIcon} /> : habit.mark}
                    </span>
                    <span className="v2-habit-row__copy">
                      <strong>{habit.label}</strong>
                      <span>{habit.minimum || terms.minimumMissing}</span>
                    </span>
                    <span className="v2-habit-row__cadence">
                      {habit.cadence.toLowerCase() === 'daily' ? terms.daily : habit.cadence}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="v2-empty-state">
            {copy.habits.empty}
            <button type="button" className="nook-text-action" onClick={jumpToAdd}>{copy.habits.first}</button>
          </div>
        )}
        </section>

        <section className="v2-rhythm" aria-labelledby="v2-rhythm-title">
        <div className="v2-section-heading">
          <div>
            <h2 id="v2-rhythm-title" tabIndex={-1} className="v2-section-heading__title">{copy.habits.rhythm.title}</h2>
            {activeHabits.length > 0 && <p className="v2-section-heading__description">{copy.habits.rhythm.description}</p>}
          </div>
        </div>
        {activeHabits.length ? (
          <ul className="v3-rhythm-grove" aria-label={copy.habits.rhythm.listLabel}>
            {activeHabits.map((habit) => {
              const checkedToday = logValueFor(habitLogs, habit.id, dayKey) > 0;
              const streak = currentHabitStreak(habit.id, habitLogs, dayKey);
              return (
                <HabitRhythmTree
                  key={habit.id}
                  habitLabel={habit.label}
                  streak={streak}
                  streakLabel={copy.habits.rhythm.streak(streak)}
                  checkedToday={checkedToday}
                  actionLabel={`${formatDayKey(dayKey, 'archive')} · ${checkedToday
                    ? copy.habits.uncheckToday(habit.label)
                    : copy.habits.checkToday(habit.label)}`}
                  onToggle={() => onToggleToday(habit.id, checkedToday ? 0 : 1)}
                />
              );
            })}
          </ul>
        ) : (
          <p className="v2-empty-state">{copy.habits.rhythm.empty}</p>
        )}
        </section>

        <form className="v2-inline-add v2-inline-add--habit" onSubmit={submitHabit} aria-labelledby="v2-add-habit-title">
        <div className="v2-inline-add__heading">
          <Plus {...actionIcon} />
          <div>
            <h2 id="v2-add-habit-title">{copy.habits.add.title}</h2>
            <p>{copy.habits.example}</p>
          </div>
        </div>
        <div className="v2-inline-add__fields">
          <div className="v2-field-group">
            <label htmlFor={habitNameId}>{copy.habits.add.name} *</label>
            <input
              id={habitNameId}
              required
              className="v2-field"
              value={habitName}
              onChange={(event) => setHabitName(event.target.value)}
              maxLength={NOOK_INPUT_LIMITS.habitLabel}
              placeholder={copy.habits.add.namePlaceholder}
              autoComplete="off"
            />
          </div>
          <div className="v2-field-group v2-field-group--wide">
            <label htmlFor={minimumId}>{copy.habits.add.minimum} *</label>
            <input
              id={minimumId}
              required
              className="v2-field"
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
              maxLength={NOOK_INPUT_LIMITS.habitMinimum}
              placeholder={copy.habits.add.minimumPlaceholder}
              autoComplete="off"
            />
          </div>
          <button type="submit" className="v2-button v2-button--primary" disabled={!habitName.trim() || !minimum.trim()}>
            {copy.habits.add.action}
          </button>
        </div>
        </form>
      </div>
    </div>
  );
}

const stackedFocus = '(max-width: 980px)';
function subscribeFocusLayout(update: () => void) {
  const query = window.matchMedia(stackedFocus);
  query.addEventListener('change', update);
  return () => query.removeEventListener('change', update);
}

export function FocusView({
  distractionDraft,
  onChangeDraft,
  saveLabel,
  lastSessionId,
  captureReview,
  dayKey,
  dayClosed,
  onAddDistraction,
  onChangeIntention,
  onChangeSessionNote,
  onCompleteTimer,
  onRemoveDistraction,
  onResetTimer,
  onEnterFocus,
  onSetPreset,
  onToggleTimer,
  sessions,
  timer,
}: FocusViewProps) {
  const { copy, formatDayKey, formatNumber, formatSessionMinutes } = useNookI18n();
  const stacked = useSyncExternalStore(subscribeFocusLayout,
    () => window.matchMedia(stackedFocus).matches, () => false);
  const intentionId = useId();
  const distractionId = useId();
  const sessionNoteId = useId();
  const timerCardRef = useRef<HTMLElement>(null);
  const [historyDay, setHistoryDay] = useState<string | null>(null);
  const historyDays = lastSevenDayKeys(dayKey);
  const profiles = focusProfiles(copy);
  const profile = profiles.find((item) => item.minutes === timer.presetMinutes);
  const lastSession = lastSessionId ? sessions.find((session) => session.id === lastSessionId) : undefined;
  const completed = sessions.filter((session) => session.status === 'completed' && historyDays.includes(session.dayKey));
  const selectedDay = historyDay && historyDays.includes(historyDay) ? historyDay : dayKey;
  const selectedSessions = completed.filter((session) => session.dayKey === selectedDay).reverse();
  const [added, setAdded] = useState(false);
  const history = historyDays.map((historyDay) => ({
    dayKey: historyDay,
    minutes: completed
      .filter((session) => session.dayKey === historyDay)
      .reduce((total, session) => total + Math.max(0, session.actualMinutes), 0),
  }));
  const historyMaximum = Math.max(...history.map((item) => item.minutes), 1);
  const historyTotal = history.reduce((total, item) => total + item.minutes, 0);
  const completedSessionCount = completed.length;
  const timerHasProgress = Boolean(timer.startedAt || timer.pausedAt);
  const timerActionLabel = timer.running
    ? copy.focus.timer.pause
    : timerHasProgress
      ? copy.focus.timer.resume
      : copy.focus.timer.start;
  const timerStatus = timer.running
    ? copy.focus.timer.running
    : timerHasProgress
      ? copy.focus.timer.paused
      : copy.focus.timer.ready;

  function submitDistraction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const distraction = distractionDraft.trim();
    if (!distraction || timer.distractions.length >= NOOK_INPUT_LIMITS.distractions) return;
    onAddDistraction(distraction);
    setAdded(true);
    onChangeDraft('');
  }

  const historyPanel = (
    <section key="history" className="v2-focus-history" aria-labelledby="v2-focus-history-title">
      <div className="v2-section-heading">
        <div>
          <h2 id="v2-focus-history-title" tabIndex={-1} className="v2-section-heading__title">{copy.focus.history.title}</h2>
          <p className="v2-section-heading__description">{copy.focus.history.description}</p>
        </div>
        <span className="v2-measure">
          {completedSessionCount ? formatSessionMinutes(historyTotal) : copy.focus.history.noSessions}
        </span>
      </div>
      {completedSessionCount > 0 ? (
        <>
          <ol className="v2-focus-history__chart" aria-label={copy.focus.history.chartLabel}>
            {history.map((item) => (
              <li key={item.dayKey} data-today={item.dayKey === dayKey ? 'true' : 'false'}>
                <button type="button" className="nook-day-button"
                  aria-label={copy.focus.history.dayMinutes(
                    formatDayKey(item.dayKey, 'archive'), formatSessionMinutes(item.minutes),
                  )}
                  aria-pressed={selectedDay === item.dayKey}
                  onClick={() => setHistoryDay(item.dayKey)}
                >
                  <meter
                    className="v2-focus-history__meter"
                    min={0}
                    max={historyMaximum}
                    value={item.minutes}
                    aria-label={copy.focus.history.dayMinutes(
                      formatDayKey(item.dayKey, 'archive'),
                      formatSessionMinutes(item.minutes),
                    )}
                  />
                  <span className="v2-focus-history__value">{item.minutes > 0 && item.minutes < 1 ? '<1' : formatNumber(Math.round(item.minutes))}</span>
                  <span className="v2-focus-history__day">{formatDayKey(item.dayKey, 'weekdayShort')}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="v2-focus-history__summary">
            {copy.focus.history.completed(completedSessionCount)}
          </p>
          <section className="nook-sessions" aria-live="polite">
            <h3>{formatDayKey(selectedDay, 'archive')}</h3>
            {selectedSessions.length ? selectedSessions.map((session) => (
              <article key={session.id} tabIndex={-1} id={`session-${session.id}`}>
                <strong>{session.intention || copy.focus.room.intentionFallback}</strong>
                <span>{formatSessionMinutes(session.actualMinutes)}</span>
                {session.sessionNote && <p>{session.sessionNote}</p>}
              </article>
            )) : <p>{copy.focus.none}</p>}
          </section>
        </>
      ) : (
        <div className="v2-empty-state v2-empty-state--history">
          <Timer {...sectionIcon} />
          <p>{copy.focus.history.empty}</p>
        </div>
      )}
    </section>
  );

  return (
    <div className="v2-view v2-focus-view" data-active={timerHasProgress || undefined}>
      <header className="v2-view-header">
        <div className="v2-view-header__copy">
          <p className="v2-view-header__date">{formatDayKey(dayKey)}</p>
          <h1 className="v2-view-header__title">{copy.focus.title}</h1>
          <p className="v2-view-header__description">{copy.focus.description}</p>
        </div>
      </header>

      <div className="v2-focus-view__grid">
        <section ref={timerCardRef} className="v2-focus-timer" aria-labelledby="v2-focus-timer-title">
          <span className="v2-focus-timer__glow" aria-hidden="true" />
          <div className="v2-focus-timer__topline">
            <h2 id="v2-focus-timer-title">{copy.focus.timer.title}</h2>
            {timerHasProgress ? (
              <span className="nook-active-duration">
                {timerStatus} · {formatNumber(timer.presetMinutes)} {copy.common.units.minuteShort}
              </span>
            ) : (
              <div className="v2-focus-presets" aria-label={copy.focus.timer.presetsLabel}>
                {profiles.map(({ minutes }) => (
                  <button
                    key={minutes}
                    type="button"
                    className="v2-focus-presets__button"
                    data-selected={timer.presetMinutes === minutes ? 'true' : 'false'}
                    aria-pressed={timer.presetMinutes === minutes}
                    onClick={() => onSetPreset(minutes)}
                  >
                    {formatNumber(minutes)} {copy.common.units.minuteShort}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!timerHasProgress && profile && <p className="nook-profile-name" role="status">{copy.focus.mode} · {profile.label}</p>}
          <p
            className="v2-focus-timer__digits"
            aria-label={copy.focus.timer.remaining(formatTimer(timer.remainingSeconds))}
          >
            {formatTimer(timer.remainingSeconds)}
          </p>

          <div className="v2-field-group v2-field-group--on-dark">
            <label htmlFor={intentionId}>{copy.focus.timer.intention}</label>
            <div className="v2-focus-timer__field">
              {!timer.running && !timerHasProgress && <NepMascot pose="headphones" wakeDay={dayClosed ? undefined : dayKey} />}
              <input
                id={intentionId}
                className="v2-field v2-focus-timer__intention"
                value={timer.intention}
                onChange={(event) => onChangeIntention(event.target.value)}
                maxLength={NOOK_INPUT_LIMITS.focusIntention}
                placeholder={copy.focus.timer.intentionPlaceholder}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="v2-focus-timer__actions">
            <button
              type="button"
              className="v2-button v2-button--focus"
              onClick={() => {
                if (!timer.running) onEnterFocus(timerCardRef.current);
                onToggleTimer();
              }}
              aria-haspopup={!timer.running ? 'dialog' : undefined}
            >
              {timer.running
                ? <Pause {...actionIcon} />
                : <Play {...actionIcon} />}
              {timerActionLabel}
            </button>
            {timer.startedAt && (
              <button className="v2-button nook-reopen" type="button" aria-haspopup="dialog"
                onClick={() => onEnterFocus(timerCardRef.current)}>
                <ArrowsOut {...actionIcon} />{copy.focus.room.expand}
              </button>
            )}
            {timer.startedAt && <span className="nook-session-divider" aria-hidden="true" />}
            {timer.startedAt && (
              <button className="v2-button nook-end-early" type="button" onClick={onCompleteTimer}>
                <CheckCircle {...actionIcon} />
                {copy.focus.room.completeEarly}
              </button>
            )}
            <FocusReset timer={timer} hasDraft={Boolean(distractionDraft.trim())} onReset={onResetTimer} />
          </div>
          {timerHasProgress && <p className="v3-duration-lock">{copy.focus.durationLocked}</p>}
          {lastSession && !timerHasProgress && historyDays.includes(lastSession.dayKey) && (
            <button type="button" className="nook-last-session" onClick={() => {
              setHistoryDay(lastSession.dayKey);
              requestAnimationFrame(() => {
                const entry = document.getElementById(`session-${lastSession.id}`);
                entry?.focus({ preventScroll: true });
                entry?.scrollIntoView({ block: 'center' });
              });
            }}>
              {copy.focus.recorded} {formatSessionMinutes(lastSession.actualMinutes)} · {copy.focus.review}
              <ArrowRight {...inlineIcon} />
            </button>
          )}
          <p className="v2-visually-hidden" role="status" aria-live="polite">
            {copy.focus.timer.status(timerStatus)}
          </p>
        </section>

        {stacked && historyPanel}
        <section className="v2-distraction-pad" aria-labelledby="v2-distraction-title">
          <div className="v2-section-heading">
            <div>
              <h2 id="v2-distraction-title" tabIndex={-1} className="v2-section-heading__title">{copy.focus.distractions.title}</h2>
              <p className="v2-section-heading__description">{copy.focus.distractions.description}</p>
            </div>
            <span className="v2-measure">{formatNumber(timer.distractions.length)}</span>
          </div>
          <form className="v2-distraction-pad__capture" onSubmit={submitDistraction}>
            <label htmlFor={distractionId}>{copy.focus.distractions.label}</label>
            <div className="v2-distraction-pad__field-row">
              <input
                id={distractionId}
                className="v2-field"
                value={distractionDraft}
                onChange={(event) => {
                  setAdded(false);
                  onChangeDraft(event.target.value);
                }}
                maxLength={NOOK_INPUT_LIMITS.distraction}
                placeholder={copy.focus.distractions.placeholder}
                autoComplete="off"
              />
              <button
                type="submit"
                className="v2-icon-button"
                disabled={!distractionDraft.trim() || timer.distractions.length >= NOOK_INPUT_LIMITS.distractions}
                aria-label={copy.focus.distractions.add}
              >
                <Plus {...actionIcon} />
              </button>
            </div>
          </form>
          {added && timer.distractions.length > 0 && <p className="nook-captured" role="status">{copy.focus.added}</p>}
          {timer.distractions.length >= NOOK_INPUT_LIMITS.distractions && <p role="status">{copy.focus.captures.limit}</p>}
          {timer.distractions.length ? (
            <ul className="v2-distraction-list">
              {timer.distractions.map((distraction, index) => (
                <li key={`${distraction}-${index}`}>
                  <span>{distraction}</span>
                  {onRemoveDistraction && (
                    <button
                      type="button"
                      className="v2-icon-button"
                      onClick={() => {
                        setAdded(false);
                        onRemoveDistraction(index);
                      }}
                      aria-label={copy.focus.distractions.remove(distraction)}
                    >
                      <Trash {...actionIcon} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="v2-empty-state">{copy.focus.distractions.empty}</p>
          )}
          {captureReview}
        </section>

        <section className="v2-session-note" aria-labelledby="v2-session-note-title">
          <div className="v2-section-heading">
            <div>
              <h2 id="v2-session-note-title" className="v2-section-heading__title">{copy.focus.sessionNote.title}</h2>
              <p className="v2-section-heading__description">{copy.focus.sessionNote.description}</p>
            </div>
          </div>
          <label className="v2-visually-hidden" htmlFor={sessionNoteId}>{copy.focus.sessionNote.label}</label>
          <textarea
            id={sessionNoteId}
            className="v2-field v2-session-note__editor"
            value={timer.sessionNote}
            onChange={(event) => onChangeSessionNote(event.target.value)}
            maxLength={NOOK_INPUT_LIMITS.sessionNote}
            placeholder={copy.focus.sessionNote.placeholder}
            spellCheck
          />
          <p className="nook-session-save">{saveLabel}</p>
        </section>

        {!stacked && historyPanel}
      </div>
    </div>
  );
}

export function NotesView({ dailyRecords, saveError, saveLabel, todayKey, notes, onApplyTemplate, onChangeContent, onSelectDay, selectedDayKey }: NotesViewProps) {
  const { copy, formatDayKey, locale } = useNookI18n();
  const dateId = useId();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [writingDay, setWritingDay] = useState<string | null>(null);
  const writing = writingDay === selectedDayKey;
  const searchRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const archiveRef = useRef<HTMLUListElement>(null);
  const lastArchiveScroll = useRef(0);
  const days = useMemo(() => noteArchiveDays(notes, dailyRecords), [notes, dailyRecords]);
  const writtenDays = days.filter((day) => day.reflection || meaningfulMarkdown(day.content)).length;
  const closingNote = days.find((day) => day.dayKey === selectedDayKey)?.reflection ?? '';
  const reflectionRef = useRef<HTMLElement>(null);
  const targetDate = formatDayKey(selectedDayKey, 'archive');
  function jump(target: HTMLElement | null) {
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }
  function openArchive() {
    jump(document.getElementById('v2-note-archive-title'));
    if (archiveRef.current) archiveRef.current.scrollTop = lastArchiveScroll.current;
  }
  function selectNote(key: string, openReflection = false) {
    lastArchiveScroll.current = archiveRef.current?.scrollTop ?? 0;
    if (key !== selectedDayKey) setWritingDay(null);
    onSelectDay(key);
    if (openReflection) {
      requestAnimationFrame(() => {
        jump(reflectionRef.current);
        reflectionRef.current?.querySelector('mark')?.scrollIntoView({ block: 'nearest' });
      });
    } else if (window.matchMedia('(max-width: 980px)').matches) {
      requestAnimationFrame(() => jump(document.getElementById('v2-note-editor-title')));
    }
  }
  function insertTemplate(id: NoteTemplateId) {
    const start = onApplyTemplate(selectedDayKey, id);
    if (start === null) return;
    setWritingDay(selectedDayKey);
    requestAnimationFrame(() => {
      const field = editorRef.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      field.setSelectionRange(start, start);
      // Measure wrapped lines before the insertion without changing the live draft.
      const measure = field.cloneNode(false) as HTMLTextAreaElement;
      measure.removeAttribute('id');
      measure.style.cssText = `position:absolute;visibility:hidden;min-height:0;height:0;width:${field.offsetWidth}px`;
      measure.value = field.value.slice(0, start);
      field.after(measure);
      field.scrollTop = Math.max(0, measure.scrollHeight - field.clientHeight / 3);
      measure.remove();
      field.scrollIntoView({ block: 'center' });
    });
  }
  const selectedNote = notes.find((note) => note.dayKey === selectedDayKey);
  const selectedContent = selectedNote?.content ?? '';
  const emptyPage = !writing && !meaningfulMarkdown(selectedContent);
  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  const reflectionIndex = normalizedQuery ? closingNote.toLocaleLowerCase(locale).indexOf(normalizedQuery) : -1;
  const archive = normalizedQuery ? days.filter((day) => (
    day.dayKey.includes(normalizedQuery)
    || formatDayKey(day.dayKey, 'archive').toLocaleLowerCase(locale).includes(normalizedQuery)
    || formatDayKey(day.dayKey).toLocaleLowerCase(locale).includes(normalizedQuery)
    || day.content.toLocaleLowerCase(locale).includes(normalizedQuery)
    || day.reflection.toLocaleLowerCase(locale).includes(normalizedQuery)
  )) : days;
  const noteTemplates = [
    {
      id: 'morning-plan' as const,
      label: copy.notes.templates.morningPlan.label,
      description: copy.notes.morningHint,
      icon: SunHorizon,
      tone: 'peach' as const,
    },
    {
      id: 'close-day' as const,
      label: copy.notes.templates.closeDay.label,
      description: closingNote?.trim() ? copy.notes.closingHint : copy.notes.openHint,
      icon: MoonStars,
      tone: 'lavender' as const,
    },
    {
      id: 'weekly-reflection' as const,
      label: copy.notes.templates.weeklyReflection.label,
      description: copy.notes.templates.weeklyReflection.description(targetDate),
      icon: CalendarDots,
      tone: 'lime' as const,
    },
  ] satisfies ReadonlyArray<{
    id: NoteTemplateId;
    label: string;
    description: string;
    icon: Icon;
    tone: 'peach' | 'lavender' | 'lime';
  }>;

  return (
    <div className="v2-view v2-notes-view" data-writing={writing || undefined}>
      <header className={writing ? 'v2-visually-hidden' : 'v2-view-header'}>
        <div className="v2-view-header__copy">
          <p className="v2-view-header__date">{copy.notes.localNote}</p>
          <h1 className="v2-view-header__title">{copy.notes.title}</h1>
          <p className="v2-view-header__description">{copy.notes.description}</p>
        </div>
      </header>

      <div className="v2-notes-view__grid">
        <section className="v2-note-editor" aria-labelledby="v2-note-editor-title">
          <div className="v2-note-editor__toolbar">
            <div className="v2-notes-view__date-control">
              <h2 id="v2-note-editor-title" tabIndex={-1}>
                <label htmlFor={dateId}>{copy.notes.date}</label>
                <span className="v2-visually-hidden"> {targetDate}</span>
              </h2>
              <input
                id={dateId}
                className="v2-field"
                type="date"
                value={selectedDayKey}
                onChange={(event) => {
                  if (event.target.value && event.target.value !== selectedDayKey) {
                    setWritingDay(null);
                    onSelectDay(event.target.value);
                  }
                }}
              />
              <button type="button" className="v2-button v2-button--secondary" onClick={() => selectNote(todayKey)}>
                {copy.notes.today}
              </button>
            </div>
            <p data-error={Boolean(saveError)}>
              {saveError ? copy.notes.unsaved : emptyPage && closingNote ? copy.notes.reflectionOnly
                : emptyPage && selectedDayKey === todayKey ? copy.notes.emptyToday
                  : copy.common.units.words(countWords(selectedContent))}
            </p>
            <div className="nook-paper-tools">
              <button type="button" onClick={openArchive}><Archive {...inlineIcon} />{copy.notes.archive.title}</button>
              <button type="button" onClick={() => jump(document.getElementById('nook-template-target'))}>
                <Plus {...inlineIcon} />{copy.notes.insert}
              </button>
            </div>
          </div>
          {closingNote?.trim() && (
            <aside className="v3-reflection" ref={reflectionRef} tabIndex={-1} aria-label={copy.notes.reflection}>
              <strong>{copy.notes.reflection}</strong>
              <p>{reflectionIndex < 0 ? closingNote : (
                <>
                  {closingNote.slice(0, reflectionIndex)}
                  <mark>{closingNote.slice(reflectionIndex, reflectionIndex + normalizedQuery.length)}</mark>
                  {closingNote.slice(reflectionIndex + normalizedQuery.length)}
                </>
              )}</p>
            </aside>
          )}
          <label className="v2-visually-hidden" htmlFor={`${dateId}-editor`}>
            {copy.notes.dailyNote(formatDayKey(selectedDayKey, 'archive'))}
          </label>
          <textarea
            ref={editorRef}
            id={`${dateId}-editor`}
            className="v2-field v2-note-editor__textarea"
            value={selectedContent}
            onFocus={(event) => {
              // Let a pointer place the caret before collapsing the introduction.
              if (!event.currentTarget.matches(':active')) setWritingDay(selectedDayKey);
            }}
            onClick={() => setWritingDay(selectedDayKey)}
            onChange={(event) => {
              if (!writing) setWritingDay(selectedDayKey);
              onChangeContent(selectedDayKey, event.target.value);
            }}
            maxLength={NOOK_INPUT_LIMITS.noteContent}
            placeholder={copy.notes.placeholder}
            spellCheck
          />
          <p className="v2-note-editor__save-note" data-error={Boolean(saveError)} role="status">
            {saveLabel}
          </p>
        </section>

        <aside className="v2-note-archive" aria-labelledby="v2-note-archive-title">
          <div className="v2-section-heading">
            <div>
              <h2 id="v2-note-archive-title" tabIndex={-1} className="v2-section-heading__title">{copy.notes.archive.title}</h2>
              <p className="v2-section-heading__description">{copy.notes.written} · {writtenDays}</p>
            </div>
            <Archive {...sectionIcon} />
          </div>
          <div className="v2-search-field">
            <MagnifyingGlass {...actionIcon} />
            <label className="v2-visually-hidden" htmlFor={searchId}>{copy.notes.archive.searchLabel}</label>
            <input
              ref={searchRef}
              id={searchId}
              className="v2-field"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={500}
              placeholder={copy.notes.archive.searchPlaceholder}
            />
          </div>
          {normalizedQuery && (
            <div className="nook-query">
              <span role="status">{archive.length
                ? `${copy.notes.matches} · ${archive.length}`
                : `${copy.notes.notFound} “${query.trim()}”`}</span>
              <button type="button" className="nook-text-action" onClick={() => {
                setQuery('');
                lastArchiveScroll.current = 0;
                searchRef.current?.focus();
              }}>{copy.notes.clear}</button>
            </div>
          )}
          {archive.length ? (
            <ul className="v2-note-archive__list" ref={archiveRef}>
              {archive.map((note) => {
                const isReflection = Boolean(note.reflection) && (!meaningfulMarkdown(note.content)
                  || Boolean(normalizedQuery && note.reflection.toLocaleLowerCase(locale).includes(normalizedQuery)));
                const text = isReflection ? note.reflection : note.content;
                const index = normalizedQuery ? text.toLocaleLowerCase(locale).indexOf(normalizedQuery) : -1;
                const previewStart = index > 24 ? text.lastIndexOf(' ', index - 12) + 1 : 0;
                const preview = index < 0 ? (isReflection ? text : meaningfulMarkdown(text))
                  : `${previewStart > 0 ? '…' : ''}${text.slice(previewStart, index + normalizedQuery.length + 60)}`;
                return (
                  <li key={note.dayKey}>
                    <button
                      type="button"
                      className="v2-note-archive__item"
                      data-selected={note.dayKey === selectedDayKey ? 'true' : 'false'}
                      aria-pressed={note.dayKey === selectedDayKey}
                      onClick={() => selectNote(note.dayKey, isReflection)}
                    >
                      <span className="v2-note-archive__date">{formatDayKey(note.dayKey, 'archive')}</span>
                      <span className="v2-note-archive__preview">{preview || (note.dayKey === todayKey ? copy.notes.emptyToday : copy.notes.archive.emptyNote)}</span>
                      <span className="v2-note-archive__words">
                        {isReflection ? copy.notes.reflectionTag : copy.common.units.words(countWords(note.content))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : !normalizedQuery && (
            <p className="v2-empty-state" role="status">{copy.notes.archive.empty}</p>
          )}
        </aside>
      </div>

      <PremiumPreview
        className="v2-note-templates"
        title={copy.notes.templates.title}
        description={copy.notes.templates.description}
      >
        <p id="nook-template-target" tabIndex={-1}>{copy.notes.append} <strong>{targetDate}</strong></p>
        <div className="v2-note-templates__list">
          {noteTemplates.map((template) => {
            const TemplateIcon = template.icon;
            return (
              <button
                key={template.id}
                type="button"
                className="v2-note-template"
                data-tone={template.tone}
                onClick={() => insertTemplate(template.id)}
              >
                <span className="v2-note-template__icon" aria-hidden="true">
                  <TemplateIcon {...sectionIcon} />
                </span>
                <span className="v2-note-template__copy">
                  <strong>{template.label}</strong>
                  <span>{template.description}</span>
                  {template.id === 'weekly-reflection' && (
                    <span className="nook-week-preview">
                      {copy.notes.templates.weeklyReflection.content.split('\n').filter((line) => line.startsWith('**')).map((line) => (
                        <span key={line}>{line.slice(2, -2)}</span>
                      ))}
                    </span>
                  )}
                </span>
                <ArrowRight className="v2-note-template__arrow" {...inlineIcon} />
              </button>
            );
          })}
        </div>
      </PremiumPreview>
    </div>
  );
}
