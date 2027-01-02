'use client';

import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useMemo } from 'react';
import type { Language } from './nook-state';

export type { Language } from './nook-state';

export const DEFAULT_LANGUAGE: Language = 'en';
export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const satisfies readonly Language[];

const LANGUAGE_LOCALES: Record<Language, string> = {
  en: 'en-US',
  vi: 'vi-VN',
};

const englishCopy = {
  common: {
    productName: 'Nook',
    nep: 'Play with Nép',
    nepKeys: 'Enter to tap the cheek. Use the up arrow for the sprout, left or right to wave, and down for peekaboo.',
    tagline: 'Your day, quietly in focus.',
    local: 'Local',
    ownerPreview: 'Owner preview',
    premiumPreview: 'Premium preview · local',
    actions: {
      add: 'Add',
      back: 'Back',
      cancel: 'Cancel',
      closeDialog: 'Close dialog',
      continue: 'Continue',
      delete: 'Delete',
      notNow: 'Not now',
      save: 'Save',
      undo: 'Undo',
    },
    units: {
      minuteShort: 'min',
      minutes: 'minutes',
      words: (count: number) => `${count} ${count === 1 ? 'word' : 'words'}`,
      tasks: (count: number) => `${count} ${count === 1 ? 'task' : 'tasks'}`,
      habits: (count: number) => `${count} ${count === 1 ? 'habit' : 'habits'}`,
      notes: (count: number) => `${count} ${count === 1 ? 'note' : 'notes'}`,
      days: (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`,
      sessions: (count: number) => `${count} ${count === 1 ? 'session' : 'sessions'}`,
    },
  },
  nav: {
    labels: {
      today: 'Today',
      habits: 'Habits',
      home: 'Home',
      focus: 'Focus',
      notes: 'Notes',
    },
    openHome: 'Open Nook home',
    currentView: 'Current view',
    appControls: 'App controls',
    sections: 'Nook sections',
    useLightTheme: 'Use light theme',
    useDarkTheme: 'Use dark theme',
    openSettings: 'Open settings',
    focusTimerRunning: 'Focus timer is running',
  },
  loading: {
    opening: 'Opening your local Nook…',
  },
  onboarding: {
    dialogLabel: 'Welcome to Nook',
    languageLabel: 'Choose language',
    languageNames: {
      en: 'English',
      vi: 'Tiếng Việt',
    },
    skip: 'Skip for now',
    back: 'Back',
    next: 'Continue',
    finish: 'Open today’s plan',
    returnToNook: 'Return to Nook',
    progressLabel: 'Onboarding progress',
    journeyLabel: 'How a day moves through Nook',
    starterLabel: 'Your first three actions in Nook',
    stepStatus: (current: number, total: number) => `Guide ${current}/${total}`,
    steps: {
      welcome: {
        title: 'A calmer day, one move at a time.',
        description: 'Nook turns what you can honestly carry today into one clear next move—without an account or a cloud.',
        note: 'About two minutes. Your data stays on this device.',
      },
      shape: {
        title: 'Use Nook as a daily loop.',
        description: 'Plan what fits, protect one Anchor, tend the smallest honest habit, then close the day.',
        note: 'Home always points to the next useful move.',
      },
      ready: {
        title: 'Make a plan for today.',
        description: 'Choose your energy and time, add an Anchor in Today, then open Focus from Home.',
        note: 'Nothing is created until you choose it.',
      },
    },
    journey: [
      { label: 'Plan', detail: 'Capacity + one Anchor' },
      { label: 'Focus', detail: 'Protect one intention' },
      { label: 'Tend', detail: 'Do the honest minimum' },
      { label: 'Close', detail: 'Keep one useful line' },
    ],
    concepts: [
      { term: 'Capacity', definition: 'Time available today.' },
      { term: 'Anchor', definition: 'Today’s most important task.' },
    ],
    starter: [
      { label: 'Open the day', detail: 'Choose your energy and available time.' },
      { label: 'Add one Anchor', detail: 'Place the work that matters in Today.' },
      { label: 'Press Start when ready', detail: 'The timer waits for you in Focus.' },
    ],
  },
  home: {
    title: 'A day with room to breathe.',
    description: 'See what is true, then make one quiet move.',
    dailyRituals: 'Daily rituals',
    morningPlan: 'Morning plan',
    reviewMorningPlan: 'Review morning plan',
    closeDay: 'Close day',
    dayClosed: 'Day closed',
    expandTask: 'Show full title',
    collapseTask: 'Show less',
    arc: {
      title: 'Day Arc',
      description: 'A factual trace of today, not a score.',
      progressLabel: 'Completed stages in today’s arc',
      complete: 'Completed.',
      stages: {
        shape: 'Shape',
        focus: 'Focus',
        tend: 'Tend',
        close: 'Close',
      },
      actions: {
        shape: 'Open Today',
        focus: 'Open Focus',
        tend: 'Open Habits',
        close: 'Close the day',
        closed: 'Open today’s note',
      },
      tasksPlaced: (count: number) => `${count} ${count === 1 ? 'task' : 'tasks'} placed`,
      noPlan: 'No plan recorded',
      noAnchor: 'Day opened · no Anchor yet',
      focusRecorded: (minutes: string) => `${minutes} recorded`,
      noSession: 'No session recorded',
      habitsChecked: (checked: number, total: number) => `${checked} of ${total} habits checked`,
      noHabits: 'No habits added',
      noteWaiting: 'A note is waiting',
      noClosingNote: 'No closing note yet',
    },
    quietMove: {
      label: 'Next quiet move',
      readyToCloseTitle: 'The day is ready to close.',
      readyToCloseDetail: 'Leave one honest line while the shape of the day is still clear.',
      closeAction: 'Close the day',
      closedTitle: 'The day is closed.',
      closedDetail: 'Nothing else needs to be optimized. Your note remains available when you want it.',
      openNoteAction: 'Open today’s note',
      shapeTitle: 'Give the day a believable shape.',
      shapeDetail: 'Set a capacity and choose one anchor before adding more.',
      morningPlanAction: 'Morning plan',
      chooseAnchorTitle: 'Choose the work that would make today count.',
      chooseAnchorDetail: 'Your capacity is set. Add one Anchor in Today before anything else.',
      addAnchorAction: 'Open Today to choose a task',
      anchorDetail: (category: string, minutes: string) => `${category} · ${minutes} · today’s anchor`,
      anchorDetailWithoutCategory: (minutes: string) => `${minutes} · today’s anchor`,
      focusAnchorAction: 'Focus this anchor',
      anchorReady: 'Your first plan is ready. This is how Nook turns an Anchor into the next move.',
      chooseTaskTitle: 'Choose the next useful task.',
      remainingTasks: (count: number) => `${count} ${count === 1 ? 'task remains' : 'tasks remain'}, with no unfinished anchor.`,
      reviewTodayAction: 'Review today',
      tendTitle: 'Tend one small thing.',
      tendDetail: 'The task list is clear. A minimum version is enough.',
      openHabitsAction: 'Open habits',
      noteTitle: 'Leave a breadcrumb.',
      noteDetail: 'One line is enough to make the day easier to remember.',
    },
    compass: {
      title: 'Weekly Compass',
      linksLabel: 'Explore the last seven days',
      weekTasks: 'Completed in the last seven days',
      noTasks: 'No tasks completed in these seven days.',
      hideTasks: 'Close task list',
      actions: {
        tasks: 'Show tasks completed in the last seven days',
        focus: 'Open seven-day Focus history',
        habits: 'Open the seven-day Habits rhythm',
        notes: 'Open the Notes archive',
      },
      revealAfter: (count: number) => `${count} more ${count === 1 ? 'day' : 'days'} needed`,
      recordedDays: (observed: number, minimum: number) => `${observed}/${minimum} days recorded`,
      activeDays: (count: number) => `${count} days recorded`,
      tasksCompleted: 'Tasks completed',
      focusRecorded: 'Focus recorded',
      habitCheckIns: 'Habit check-ins',
      noteDays: 'Note days',
    },
  },
  today: {
    unset: 'No time budget yet',
    setTime: 'Set time budget',
    preview: 'See how to replan',
    noMove: 'No unfinished Support or Optional tasks can move. Adjust your available time or your Anchor.',
    tomorrow: 'Move to tomorrow',
    overflow: 'still over by',
    left: 'Today’s plan now uses',
    demote: 'will move to Support.',
    demoted: 'moved to Support.',
    laneRestored: 'Previous priorities restored.',
    optional: 'optional',
    title: 'Make the day believable.',
    description: 'One anchor, useful support, and optional work only if there is room.',
    capacity: {
      title: 'Daily capacity',
      fits: (minutes: number) => `${minutes} minutes of room remain.`,
      over: (minutes: number) => `${minutes} minutes over capacity.`,
      available: 'Available minutes',
      error: 'Enter a whole number from 0 to 1440 minutes.',
      increase: 'Add 15 minutes',
      decrease: 'Subtract 15 minutes',
      plannedAvailable: (planned: string, available: string) => `${planned} planned, ${available} available`,
      completed: (minutes: string) => `${minutes} completed today`,
    },
    capture: {
      title: 'Quick capture',
      description: 'Give the task a name, a realistic duration, and a place in today.',
      closeLabel: 'Close add task',
      task: 'Task',
      taskPlaceholder: 'What needs a place today?',
      category: 'Category',
      categoryPlaceholder: 'Personal',
      minutes: 'Minutes',
      minutesHint: '5–720 min, in steps of 5.',
      minutesError: 'Enter 5 to 720 minutes in steps of 5.',
      minutesNear: (lower: number, upper: number) => `Try ${lower} or ${upper} minutes.`,
      lane: 'Lane',
      addTask: 'Add task',
    },
    firstAnchor: {
      title: 'Start with one Anchor.',
      description: 'Name the task that would make today count and estimate it honestly. Support and Optional work can come later.',
      laneGuide: 'Anchor leads the day. Support helps it. Optional can wait.',
    },
    lanes: {
      anchor: {
        label: 'Anchor',
        description: 'The work that would make today count.',
      },
      support: {
        label: 'Support',
        description: 'Useful work that keeps the day moving.',
      },
      optional: {
        label: 'Optional',
        description: 'Good to do only if there is room.',
      },
      fallback: 'Task lane',
    },
    taskA11y: {
      markIncomplete: (title: string) => `Mark ${title} incomplete`,
      complete: (title: string) => `Complete ${title}`,
      lane: (title: string, lane: string) => `Lane for ${title}: ${lane}`,
      focus: (title: string) => `Focus on ${title}`,
      delete: (title: string) => `Delete ${title}`,
    },
    emptyLane: 'Nothing placed here today.',
    history: {
      title: 'Recent tasks',
      description: 'Add a saved task to this lane again.',
      addAgain: 'Add again',
      addedToday: 'Added today',
      addA11y: (title: string, lane: string) => `Add ${title} to ${lane} today`,
      addedA11y: (title: string, lane: string) => `${title} is already in ${lane} today`,
    },
  },
  habits: {
    first: 'Add your first habit',
    marked: 'Done today',
    mark: 'Tap to check in',
    example: 'Both fields are required. Try Reading → One page.',
    required: 'A minimum is required. Your previous value has been restored.',
    title: 'Small enough to keep.',
    description: 'Track the rhythm without turning a missed day into a verdict.',
    checkedToday: (checked: number, total: number) => `${checked} of ${total} checked today`,
    minimumTitle: 'Today’s minimum versions',
    minimumDescription: 'The smallest honest version still counts.',
    checkToday: (label: string) => `Check ${label} for today`,
    uncheckToday: (label: string) => `Uncheck ${label} for today`,
    empty: 'No habits yet. Add one with a minimum version you can keep on a difficult day.',
    rhythm: {
      title: 'Seven-day rhythm',
      description: 'Each consecutive check-in grows one fruit. Keep seven and the tree holds its flame.',
      listLabel: 'Habit trees and current streaks',
      streak: (count: number) => count === 0
        ? 'No fruit yet'
        : count >= 7
          ? 'Seven days held'
          : `${count} ${count === 1 ? 'day' : 'days'} held`,
      noRecord: 'no record',
      checked: 'checked',
      notChecked: 'not checked',
      cell: (habit: string, date: string, state: string) => `${habit}, ${date}: ${state}`,
      toggleToday: (cell: string) => `${cell}. Toggle today.`,
      empty: 'The rhythm will appear after the first habit is added.',
    },
    add: {
      title: 'Add a habit',
      description: 'Name the habit and the version that still works on a low-energy day.',
      name: 'Habit name',
      namePlaceholder: 'Name a repeatable action',
      minimum: 'Minimum version',
      minimumPlaceholder: 'What is the smallest honest version?',
      action: 'Add habit',
    },
  },
  focus: {
    mode: 'Mode',
    list: 'Thoughts',
    added: 'Added to this session.',
    removed: 'Thought removed.',
    restored: 'Thought restored.',
    review: 'View last session',
    recorded: 'Recorded',
    none: 'No completed sessions on this day.',
    denied: 'Focus alerts are blocked. You can allow them in browser settings.',
    unavailable: 'System alerts are unavailable here. Follow the timer in Nook.',
    failed: 'Alert delivery failed. The timer is still active.',
    muted: 'Notifications are off. The timer still works.',
    until: 'Ends at',
    privatePause: 'Resume when ready.',
    title: 'Protect one clear intention.',
    description: 'The timer holds the boundary. Loose thoughts can wait in the distraction pad.',
    sessionRunning: 'Session running',
    durationLocked: 'Finish or reset this session to change the duration.',
    resetHint: 'Reset clears elapsed time and keeps your task, thoughts and session note.',
    resetQuestion: (time: string) => `Reset and lose ${time} of focus time?`,
    resetKeep: 'Your task, saved thoughts and session note will stay.',
    resetDraft: 'The unsaved draft will be lost.',
    resetConfirm: 'Reset timer',
    switchTitle: 'Switch the task in Focus?',
    switchActive: 'The timer keeps its progress. This session will be linked to the new task.',
    switchDraft: 'Switching replaces the intention you entered.',
    keepTask: 'Keep current intention',
    switchTask: 'Switch task',
    captures: {
      restored: 'Thought restored.',
      stale: 'This session has changed. Check the remaining thoughts.',
      draft: 'Unsaved thought',
      draftHint: 'Save it with this session before you reload or close the page.',
      keepDraft: 'Save thought',
      dropDraft: 'Discard draft',
      title: 'Thoughts to review',
      hint: 'These stay in Focus until you move or discard them.',
      move: 'Move to note',
      discard: 'Discard',
      moved: (date: string) => `Added to the note for ${date}.`,
      discarded: 'Thought discarded.',
      full: 'No room in that note. Your thought is still here.',
      limit: 'The list is full. Remove a thought before adding another.',
    },
    room: {
      title: 'Deep focus',
      minimize: 'Minimize',
      runningTitle: 'You’re in focus.',
      runningDescription: 'One intention. Everything else can wait.',
      pausedTitle: 'Focus is paused.',
      pausedDescription: 'Take a breath. Continue when you’re ready.',
      completedTitle: 'Your session is complete.',
      completedDescription: 'Your focused time has been saved on this device.',
      remaining: 'Time remaining',
      intentionFallback: 'A little space for one thing.',
      backToFocus: 'Back to Focus',
      completeEarly: 'Finish early',
      reset: 'Reset session',
      quickCapture: 'Quick capture',
      expand: 'Open session',
      minimizeHint: 'Minimize or press Esc. Your timer keeps its state.',
    },
    notifications: {
      runningTitle: 'Focus in progress',
      runningBody: (intention: string, endTime: string) => `${intention} · Ends at ${endTime}`,
      pausedTitle: 'Focus paused',
      pausedBody: (intention: string) => `${intention} · Open Nook when you’re ready.`,
      completedTitle: 'Focus session complete',
      completedBody: (minutes: string) => `${minutes} saved on this device.`,
      underOneMinute: 'less than 1 min',
    },
    timer: {
      title: 'Focus timer',
      presetsLabel: 'Focus duration presets',
      remaining: (time: string) => `${time} remaining`,
      intention: 'Intention',
      intentionPlaceholder: 'What gets your full attention?',
      start: 'Start focus',
      pause: 'Pause',
      resume: 'Resume focus',
      reset: 'Reset focus timer',
      status: (status: string) => `Focus timer ${status}.`,
      ready: 'ready',
      running: 'running',
      paused: 'paused',
    },
    distractions: {
      title: 'Distraction pad',
      description: 'Capture it without leaving the session.',
      label: 'Waiting thought',
      placeholder: 'Park a thought for later',
      add: 'Add distraction',
      remove: (thought: string) => `Remove distraction: ${thought}`,
      empty: 'Nothing is waiting here.',
    },
    sessionNote: {
      title: 'Session note',
      description: 'Review this note in the session history.',
      label: 'Focus session note',
      placeholder: 'What changed, clarified, or should continue next time?',
    },
    history: {
      title: 'Seven-day focus history',
      description: 'Completed session minutes, recorded on this device.',
      noSessions: 'No sessions',
      chartLabel: 'Focus minutes for the last seven days',
      dayMinutes: (date: string, minutes: string) => `${date}: ${minutes}`,
      completed: (count: number) => `${count} completed ${count === 1 ? 'session' : 'sessions'} in this window.`,
      empty: 'No completed focus sessions are recorded in this seven-day window.',
    },
  },
  notes: {
    today: 'Today',
    emptyToday: 'Today’s page · unwritten',
    written: 'Days with writing',
    clear: 'Clear search',
    matches: 'Results',
    notFound: 'No results for',
    insert: 'Insert template',
    append: 'Append to the end of',
    morningHint: 'Inserts an outline without changing available time.',
    closingHint: 'Your reflection is above the editor. This only adds questions.',
    openHint: 'Inserts prompts without closing your day.',
    full: 'Not enough space for this template. Your note is unchanged.',
    undone: 'Inserted text removed.',
    title: 'A page for each day.',
    description: 'Search the archive, choose a date, and keep the note on this device.',
    date: 'Note date',
    localNote: 'Local note',
    unsaved: 'Not saved',
    dailyNote: (date: string) => `Daily note for ${date}`,
    placeholder: 'Write one line worth finding again.',
    saveNote: 'Changes stay on this device.',
    reflection: 'Day closing reflection',
    reflectionTag: 'Reflection',
    reflectionOnly: 'Reflection saved',
    archive: {
      title: 'Archive',
      datedNotes: (count: number) => `${count} dated ${count === 1 ? 'note' : 'notes'}`,
      searchLabel: 'Search notes',
      searchPlaceholder: 'Search dates or words',
      emptyNote: 'Empty note',
      noMatch: 'No notes match this search.',
      empty: 'No dated notes yet.',
    },
    templates: {
      title: 'Note templates',
      description: 'Templates add structure only. They do not generate content or send note text away.',
      morningPlan: {
        label: 'Insert morning outline',
        description: 'Name the anchor, the support, and what can wait.',
        content: '## Morning plan\n\n**Anchor**\n\n**Support**\n\n**What can wait**\n',
      },
      closeDay: {
        label: 'Insert evening prompts',
        description: 'Record what moved, what did not, and what to release.',
        content: '## Close the day\n\n**What moved**\n\n**What felt difficult**\n\n**What I can release**\n',
      },
      weeklyReflection: {
        label: 'Insert weekly reflection prompts',
        description: (date: string) => `Write your own reflection on the page for ${date}.`,
        content: '## Weekly reflection\n\n**What had momentum**\n\n**What asked for too much**\n\n**One adjustment for next week**\n',
      },
    },
  },
  premium: {
    sectionLabel: (title?: string) => title ? `${title}, premium preview` : 'Premium preview',
    replan: {
      title: 'Local Replan',
      description: 'Nook explains the overload, then moves Optional work first and Support work second. The Anchor stays put.',
      overCapacity: (minutes: number) => `${minutes} minutes over today’s capacity. No calendar or cloud service is involved.`,
      fits: 'Today fits the capacity you set. Replan will wait until it has a real reason.',
      action: 'Replan overflow',
    },
    routine: {
      title: 'Routine Designer',
      shortcut: 'Edit minimums',
      description: 'Choose a minimum for each habit. Changes save on this device when you leave the field.',
      minimumFor: (habit: string) => `Minimum version for ${habit}`,
      empty: 'Add a habit before tuning its minimum version.',
    },
    profiles: {
      title: 'Focus profiles',
      description: 'Choose a repeatable local profile. Native app shielding and offline soundscapes come in the mobile wave.',
      groupLabel: 'Premium focus profiles',
      reset: 'Reset',
      steady: 'Steady',
      deep: 'Deep',
      immersion: 'Immersion',
    },
  },
  dialogs: {
    energy: {
      low: { label: 'Low', description: 'Keep the list light.' },
      steady: { label: 'Steady', description: 'A measured working rhythm.' },
      bright: { label: 'Bright', description: 'Room for something ambitious.' },
    },
    morning: {
      closeLabel: 'Close morning plan',
      kicker: 'Morning plan',
      title: 'Make room for what fits.',
      description: 'Set an honest pace before choosing what belongs in today.',
      energyLegend: 'How is your energy?',
      focusTime: 'Available focus time',
      minutes: 'minutes',
      hint: 'You can change this later.',
      cancel: 'Not now',
      submit: 'Plan the day',
    },
    closeDay: {
      edit: 'Edit reflection',
      editDescription: 'The original closing time and your task list stay the same.',
      saveChanges: 'Save changes',
      closeLabel: 'Close end-of-day reflection',
      kicker: 'Close the day',
      title: 'Leave the day where it is.',
      description: 'Keep one useful thought. The rest can wait for tomorrow.',
      reflection: 'One line for today · optional',
      placeholder: 'What felt worth carrying forward?',
      hint: 'Find this above the editor in Notes for today.',
      energyLegend: 'How are you ending the day?',
      cancel: 'Keep today open',
      submit: 'Close today',
    },
    backup: {
      current: 'On device',
      incoming: 'In file',
      tasks: 'Tasks',
      habits: 'Habits',
      sessions: 'Focus sessions',
      pages: 'Written pages',
      retry: 'Choose another file',
      undoHint: 'Undo is available briefly, until your next edit. Export first for a lasting copy.',
      scope: 'All local data, including notes and saved thoughts',
      jump: 'Backup',
      guide: 'Guide',
      resetZone: 'Remove local data',
      closeLabel: 'Close settings',
      settingsKicker: 'Settings',
      settingsTitle: 'Nook, set up for you.',
      settingsDescription: 'Choose a language, revisit the short introduction, or manage the data stored on this device.',
      kicker: 'Local backup',
      title: 'Your data stays with you.',
      description: 'Nook uses no account or cloud sync. Export and import use a JSON file you control; nothing is uploaded.',
      privacyNote: 'Export a current copy before importing another file or resetting this device.',
      exportTitle: 'Export backup',
      exportDescription: 'Save a private JSON copy.',
      importTitle: 'Import backup',
      importDescription: 'Nook JSON · review before replacing data.',
      resetTitle: 'Start fresh on this device',
      resetDescription: 'Export first to keep a copy of your work.',
      resetAction: 'Reset local data',
      languageTitle: 'Language',
      languageDescription: 'Choose the language used throughout Nook.',
      replayTitle: 'First-run introduction',
      replayDescription: 'Replay the three-step introduction. Your current data stays in place.',
      replayAction: 'Replay onboarding',
    },
    quickActions: {
      plan: 'Plan',
      work: 'Do',
      end: 'Wrap up',
      data: 'Data',
      kicker: 'Quick actions',
      title: 'Where should the day move?',
      openMorning: 'Open Morning Plan',
      reviewToday: 'Review Today',
      startFocus: 'Open Focus',
      closeDay: 'Close the Day',
      backup: 'Backup & privacy',
    },
    importConfirm: {
      kicker: 'Review backup',
      title: 'Replace data on this device?',
      keep: 'Keep current data',
      replace: 'Replace with backup',
    },
    resetConfirm: {
      kicker: 'Local reset',
      title: 'Delete Nook data on this device?',
      description: 'This removes tasks, habits, sessions and notes in this browser.',
      undoHint: 'You can undo briefly on this page. Editing, reloading or leaving ends undo. Export first to keep a copy.',
      keep: 'Keep my data',
      reset: 'Reset local data',
    },
  },
  footer: {
    privacy: 'No account. No cloud. No tracking.',
    save: {
      loading: 'Checking local storage…',
      saving: 'Saving on this device…',
      saved: 'Saved on this device',
      error: 'Save unavailable · export a backup',
    },
    quickActions: 'Ctrl/⌘ K · Quick actions',
  },
  messages: {
    readError: 'Cannot read the saved data. It has not been overwritten. Changes here will not be saved until you import a backup or reset.',
    saveError: 'Could not save on this device. Keep this tab open and export a backup.',
    focusComplete: 'Focus session complete. The real minutes are in your rhythm.',
    focusNotificationUnavailable: 'Install Nook and allow notifications in your device settings to receive focus alerts.',
    anchorSet: (movedPrevious: boolean) => movedPrevious
      ? 'Anchor set. The previous Anchor moved to Support.'
      : 'Anchor set for today.',
    anchorReady: 'Your Anchor is now the next quiet move on Home.',
    taskAdded: 'Task added to today.',
    taskRepeated: 'Task added again for today.',
    undoExpired: 'Your latest changes were kept. This action can no longer be undone.',
    taskRestored: 'Task restored.',
    taskRemoved: 'Task removed. Undo is available for a moment.',
    morningSaved: 'Morning plan saved on this device.',
    morningNextAnchor: 'Your time budget is saved.',
    dayClosed: 'Today is closed. Nothing else needs to be optimized.',
    reflectionUpdated: 'Reflection updated.',
    habitAdded: 'Habit added with a minimum version.',
    alreadyFits: 'Today already fits inside the capacity you set.',
    anchorOverload: 'The overload is in the Anchor. Nook will not move it without your choice.',
    previousPlanRestored: 'Previous day plan restored.',
    replanMoved: (count: number) => `Local Replan moved ${count} ${count === 1 ? 'task' : 'tasks'} to tomorrow.`,
    templateAdded: 'Template added to this local note.',
    backupExported: 'Download started.',
    invalidBackup: 'Invalid backup. Your data is unchanged. Choose a JSON file exported by Nook.',
    previousDataRestored: 'Previous local data restored.',
    backupImported: 'Backup imported. Undo is available for a moment.',
    dataReset: 'Local Nook data reset. Undo is available for a moment.',
  },
} as const;

type WidenCopy<T> = T extends (...args: infer Args) => infer Result
  ? (...args: Args) => WidenCopy<Result>
  : T extends string
    ? string
    : T extends object
      ? { readonly [Key in keyof T]: WidenCopy<T[Key]> }
      : T;

export type NookCopy = WidenCopy<typeof englishCopy>;

const vietnameseCopy = {
  common: {
    productName: 'Nook',
    nep: 'Chơi với Nép',
    nepKeys: 'Nhấn Enter để chạm má. Dùng mũi tên lên để chạm lá, trái hoặc phải để vẫy tay, xuống để chơi ú òa.',
    tagline: 'Một ngày rõ việc, nhẹ đầu.',
    local: 'Trên thiết bị',
    ownerPreview: 'Bản xem trước',
    premiumPreview: 'Xem trước Premium · lưu trên thiết bị',
    actions: {
      add: 'Thêm',
      back: 'Quay lại',
      cancel: 'Hủy',
      closeDialog: 'Đóng hộp thoại',
      continue: 'Tiếp tục',
      delete: 'Xóa',
      notNow: 'Lúc khác',
      save: 'Lưu',
      undo: 'Hoàn tác',
    },
    units: {
      minuteShort: 'phút',
      minutes: 'phút',
      words: (count: number) => `${count} từ`,
      tasks: (count: number) => `${count} công việc`,
      habits: (count: number) => `${count} thói quen`,
      notes: (count: number) => `${count} ghi chú`,
      days: (count: number) => `${count} ngày`,
      sessions: (count: number) => `${count} phiên`,
    },
  },
  nav: {
    labels: {
      today: 'Hôm nay',
      habits: 'Thói quen',
      home: 'Trang chủ',
      focus: 'Tập trung',
      notes: 'Ghi chú',
    },
    openHome: 'Mở trang chủ Nook',
    currentView: 'Mục đang mở',
    appControls: 'Các nút điều khiển Nook',
    sections: 'Các mục trong Nook',
    useLightTheme: 'Chuyển sang giao diện sáng',
    useDarkTheme: 'Chuyển sang giao diện tối',
    openSettings: 'Mở cài đặt',
    focusTimerRunning: 'Bộ hẹn giờ tập trung đang chạy',
  },
  loading: {
    opening: 'Đang mở Nook…',
  },
  onboarding: {
    dialogLabel: 'Làm quen với Nook',
    languageLabel: 'Chọn ngôn ngữ',
    languageNames: {
      en: 'English',
      vi: 'Tiếng Việt',
    },
    skip: 'Để sau',
    back: 'Quay lại',
    next: 'Tiếp tục',
    finish: 'Mở kế hoạch hôm nay',
    returnToNook: 'Trở về Nook',
    progressLabel: 'Các bước làm quen với Nook',
    journeyLabel: 'Cách một ngày diễn ra trong Nook',
    starterLabel: 'Ba việc đầu tiên nên làm trong Nook',
    stepStatus: (current: number, total: number) => `Hướng dẫn ${current}/${total}`,
    steps: {
      welcome: {
        title: 'Sắp xếp hôm nay cho vừa sức.',
        description: 'Nook giúp bạn nhìn đúng quỹ thời gian mình có và chọn việc nên làm tiếp—không cần tài khoản, không đưa dữ liệu lên mạng.',
        note: 'Mất khoảng 2 phút. Mọi dữ liệu đều nằm trên thiết bị này.',
      },
      shape: {
        title: 'Mỗi ngày đi qua bốn bước.',
        description: 'Lên kế hoạch vừa sức, chọn một việc chính, giữ thói quen ở mức tối thiểu rồi tổng kết ngày.',
        note: 'Trang chủ luôn chỉ ra việc nên làm tiếp.',
      },
      ready: {
        title: 'Bắt đầu ngay với hôm nay.',
        description: 'Đặt quỹ thời gian, thêm việc chính rồi mở Tập trung từ Trang chủ.',
        note: 'Nook chỉ lưu những gì bạn tự nhập.',
      },
    },
    journey: [
      { label: 'Lên kế hoạch', detail: 'Quỹ thời gian + một việc chính' },
      { label: 'Tập trung', detail: 'Làm trọn một việc' },
      { label: 'Giữ nhịp', detail: 'Làm ở mức tối thiểu' },
      { label: 'Tổng kết', detail: 'Ghi lại điều đáng nhớ' },
    ],
    concepts: [
      { term: 'Quỹ thời gian', definition: 'Thời gian bạn có hôm nay.' },
      { term: 'Việc chính', definition: 'Việc quan trọng nhất trong ngày.' },
    ],
    starter: [
      { label: 'Bắt đầu ngày', detail: 'Chọn mức năng lượng và quỹ thời gian.' },
      { label: 'Thêm một việc chính', detail: 'Chọn việc ưu tiên ở mục Hôm nay.' },
      { label: 'Bạn tự bấm Bắt đầu', detail: 'Đồng hồ chờ bạn ở mục Tập trung.' },
    ],
  },
  home: {
    title: 'Hôm nay, làm gì tiếp?',
    description: 'Nắm nhanh tình hình và đi thẳng đến bước cần làm.',
    dailyRituals: 'Bắt đầu và tổng kết ngày',
    morningPlan: 'Lên kế hoạch',
    reviewMorningPlan: 'Xem lại kế hoạch',
    closeDay: 'Tổng kết ngày',
    dayClosed: 'Đã tổng kết',
    expandTask: 'Xem đủ tên việc',
    collapseTask: 'Thu gọn',
    arc: {
      title: 'Hành trình hôm nay',
      description: 'Bốn bước để định hướng, không phải để chấm điểm.',
      progressLabel: 'Tiến độ bốn bước hôm nay',
      complete: 'Đã hoàn thành.',
      stages: {
        shape: 'Lên kế hoạch',
        focus: 'Tập trung',
        tend: 'Giữ thói quen',
        close: 'Tổng kết',
      },
      actions: {
        shape: 'Sang mục Hôm nay',
        focus: 'Sang mục Tập trung',
        tend: 'Sang mục Thói quen',
        close: 'Tổng kết hôm nay',
        closed: 'Mở ghi chú hôm nay',
      },
      tasksPlaced: (count: number) => `Đã xếp ${count} việc`,
      noPlan: 'Chưa lên kế hoạch',
      noAnchor: 'Đã bắt đầu ngày · chưa chọn việc chính',
      focusRecorded: (minutes: string) => `${minutes} tập trung`,
      noSession: 'Chưa có phiên tập trung',
      habitsChecked: (checked: number, total: number) => `Đã làm ${checked}/${total}`,
      noHabits: 'Chưa thêm thói quen',
      noteWaiting: 'Có ghi chú để xem lại',
      noClosingNote: 'Chưa tổng kết ngày',
    },
    quietMove: {
      label: 'Việc nên làm tiếp',
      readyToCloseTitle: 'Đến lúc tổng kết hôm nay.',
      readyToCloseDetail: 'Ghi lại một điều đáng nhớ khi hôm nay vẫn còn rõ.',
      closeAction: 'Tổng kết ngày',
      closedTitle: 'Hôm nay đã xong.',
      closedDetail: 'Bạn không cần làm thêm gì. Ghi chú hôm nay vẫn ở đó khi muốn xem lại.',
      openNoteAction: 'Mở ghi chú hôm nay',
      shapeTitle: 'Lên một kế hoạch vừa sức.',
      shapeDetail: 'Chọn quỹ thời gian và một việc chính trước khi thêm việc khác.',
      morningPlanAction: 'Lên kế hoạch',
      chooseAnchorTitle: 'Chọn việc quan trọng nhất hôm nay.',
      chooseAnchorDetail: 'Quỹ thời gian đã có. Bây giờ hãy thêm một việc chính ở mục Hôm nay.',
      addAnchorAction: 'Mở Hôm nay để chọn việc',
      anchorDetail: (category: string, minutes: string) => `${category} · ${minutes} · việc chính hôm nay`,
      anchorDetailWithoutCategory: (minutes: string) => `${minutes} · việc chính hôm nay`,
      focusAnchorAction: 'Bắt đầu tập trung',
      anchorReady: 'Kế hoạch đã sẵn sàng. Việc chính đang chờ ở bước tiếp theo.',
      chooseTaskTitle: 'Chọn việc nên làm tiếp.',
      remainingTasks: (count: number) => `Còn ${count} việc chưa xong và không còn việc chính nào đang chờ.`,
      reviewTodayAction: 'Mở danh sách hôm nay',
      tendTitle: 'Giữ một thói quen nhỏ.',
      tendDetail: 'Các việc đã xong. Hôm nay chỉ cần làm thói quen ở mức tối thiểu.',
      openHabitsAction: 'Xem thói quen',
      noteTitle: 'Ghi lại một dòng.',
      noteDetail: 'Một dòng là đủ để sau này nhớ lại hôm nay.',
    },
    compass: {
      title: 'Nhìn lại 7 ngày',
      linksLabel: 'Xem chi tiết 7 ngày',
      weekTasks: 'Việc đã xong trong 7 ngày',
      noTasks: 'Chưa có việc nào hoàn thành trong 7 ngày này.',
      hideTasks: 'Đóng danh sách',
      actions: {
        tasks: 'Xem việc đã hoàn thành trong 7 ngày',
        focus: 'Mở lịch sử 7 ngày trong mục Tập trung',
        habits: 'Mở nhịp 7 ngày trong mục Thói quen',
        notes: 'Mở kho ghi chú',
      },
      revealAfter: (count: number) => `Cần thêm ${count} ngày`,
      recordedDays: (observed: number, minimum: number) => `Đã ghi ${observed}/${minimum} ngày`,
      activeDays: (count: number) => `Đã ghi ${count} ngày`,
      tasksCompleted: 'Việc đã hoàn thành',
      focusRecorded: 'Thời gian tập trung',
      habitCheckIns: 'Lần làm thói quen',
      noteDays: 'Ngày có ghi chú',
    },
  },
  today: {
    unset: 'Chưa đặt quỹ',
    setTime: 'Đặt quỹ thời gian',
    preview: 'Xem cách xếp lại',
    noMove: 'Không còn việc hỗ trợ hoặc tùy chọn có thể dời. Hãy xem lại quỹ thời gian hoặc việc chính.',
    tomorrow: 'Dời sang ngày mai',
    overflow: 'còn vượt',
    left: 'Kế hoạch còn',
    demote: 'sẽ chuyển sang Việc hỗ trợ.',
    demoted: 'đã chuyển sang Việc hỗ trợ.',
    laneRestored: 'Đã khôi phục thứ tự ưu tiên.',
    optional: 'tùy chọn',
    title: 'Xếp hôm nay cho vừa sức.',
    description: 'Chọn một việc chính, thêm việc hỗ trợ, còn việc khác có thể để sau.',
    capacity: {
      title: 'Quỹ thời gian hôm nay',
      fits: (minutes: number) => `Còn ${minutes} phút chưa xếp.`,
      over: (minutes: number) => `Kế hoạch đang vượt ${minutes} phút.`,
      available: 'Thời gian có thể dành',
      error: 'Nhập số phút nguyên từ 0 đến 1440.',
      increase: 'Tăng 15 phút',
      decrease: 'Giảm 15 phút',
      plannedAvailable: (planned: string, available: string) => `Đã xếp ${planned} / ${available}`,
      completed: (minutes: string) => `${minutes} đã hoàn thành hôm nay`,
    },
    capture: {
      title: 'Thêm việc',
      description: 'Đặt tên, ước lượng thời lượng thực tế và chọn vị trí phù hợp trong ngày.',
      closeLabel: 'Đóng cửa sổ thêm việc',
      task: 'Tên việc',
      taskPlaceholder: 'Hôm nay cần làm gì?',
      category: 'Nhóm',
      categoryPlaceholder: 'Cá nhân',
      minutes: 'Thời lượng',
      minutesHint: '5–720 phút, mỗi bước 5 phút.',
      minutesError: 'Nhập từ 5 đến 720 phút, mỗi bước 5 phút.',
      minutesNear: (lower: number, upper: number) => `Thử ${lower} hoặc ${upper} phút.`,
      lane: 'Xếp vào',
      addTask: 'Thêm việc',
    },
    firstAnchor: {
      title: 'Bắt đầu với một việc chính.',
      description: 'Chọn việc quan trọng nhất và ước lượng thời gian thực tế. Việc hỗ trợ và việc thêm có thể xếp sau.',
      laneGuide: 'Việc chính làm trước. Việc hỗ trợ giúp ngày trôi chảy. Việc thêm có thể để sau.',
    },
    lanes: {
      anchor: {
        label: 'Việc chính',
        description: 'Việc quan trọng nhất hôm nay.',
      },
      support: {
        label: 'Việc hỗ trợ',
        description: 'Những việc cần thiết để ngày trôi chảy.',
      },
      optional: {
        label: 'Nếu còn thời gian',
        description: 'Làm khi vẫn còn thời gian và năng lượng.',
      },
      fallback: 'Nhóm ưu tiên',
    },
    taskA11y: {
      markIncomplete: (title: string) => `Đánh dấu “${title}” là chưa xong`,
      complete: (title: string) => `Đánh dấu “${title}” là đã xong`,
      lane: (title: string, lane: string) => `Xếp “${title}” vào ${lane}`,
      focus: (title: string) => `Tập trung vào ${title}`,
      delete: (title: string) => `Xóa ${title}`,
    },
    emptyLane: 'Chưa có việc nào.',
    history: {
      title: 'Việc gần đây',
      description: 'Nhấp để thêm lại vào đúng mục.',
      addAgain: 'Thêm lại',
      addedToday: 'Đã thêm hôm nay',
      addA11y: (title: string, lane: string) => `Thêm lại “${title}” vào ${lane} hôm nay`,
      addedA11y: (title: string, lane: string) => `“${title}” đã có trong ${lane} hôm nay`,
    },
  },
  habits: {
    first: 'Thêm thói quen đầu tiên',
    marked: 'Hôm nay đã làm',
    mark: 'Chạm để đánh dấu',
    example: 'Cần điền cả hai ô. Ví dụ, Đọc sách → Một trang.',
    required: 'Cần một mức tối thiểu. Đã giữ lại nội dung cũ.',
    title: 'Nhỏ thôi, nhưng làm được.',
    description: 'Theo dõi sự đều đặn mà không tự trách vì một ngày bỏ lỡ.',
    checkedToday: (checked: number, total: number) => `Hôm nay: ${checked}/${total} thói quen`,
    minimumTitle: 'Mức tối thiểu hôm nay',
    minimumDescription: 'Ngày khó vẫn làm được mức này là đủ.',
    checkToday: (label: string) => `Đánh dấu đã làm ${label} hôm nay`,
    uncheckToday: (label: string) => `Bỏ đánh dấu ${label} hôm nay`,
    empty: 'Chưa có thói quen. Hãy bắt đầu bằng một việc nhỏ mà ngày mệt vẫn làm được.',
    rhythm: {
      title: 'Nhịp 7 ngày',
      description: 'Mỗi ngày liên tiếp mọc thêm một quả. Đủ 7 quả, ngọn lửa sẽ xuất hiện.',
      listLabel: 'Cây thói quen và chuỗi ngày hiện tại',
      streak: (count: number) => count === 0
        ? 'Chưa có quả'
        : count >= 7
          ? 'Đã giữ trọn 7 ngày'
          : `Liên tiếp ${count} ngày`,
      noRecord: 'chưa ghi nhận',
      checked: 'đã làm',
      notChecked: 'chưa làm',
      cell: (habit: string, date: string, state: string) => `${habit}, ${date}: ${state}`,
      toggleToday: (cell: string) => `${cell}. Nhấn để đổi trạng thái hôm nay.`,
      empty: 'Thêm thói quen để bắt đầu trồng cây.',
    },
    add: {
      title: 'Thêm thói quen',
      description: 'Chọn một hành động lặp lại và mức tối thiểu cho những ngày ít năng lượng.',
      name: 'Tên thói quen',
      namePlaceholder: 'Ví dụ: Đọc sách, đi bộ, uống nước',
      minimum: 'Mức tối thiểu',
      minimumPlaceholder: 'Ngày mệt nhất, bạn vẫn làm được gì?',
      action: 'Thêm thói quen',
    },
  },
  focus: {
    mode: 'Chế độ',
    list: 'Ý đã ghi',
    added: 'Đã thêm vào danh sách phiên này.',
    removed: 'Đã xóa ý vừa ghi.',
    restored: 'Đã khôi phục ý vừa ghi.',
    review: 'Xem phiên vừa lưu',
    recorded: 'Đã ghi',
    none: 'Ngày này chưa có phiên hoàn thành.',
    denied: 'Thông báo bị chặn. Bạn có thể bật lại trong cài đặt trình duyệt.',
    unavailable: 'Thiết bị hoặc trình duyệt chưa hỗ trợ thông báo ở đây. Bạn vẫn có thể theo dõi giờ trong Nook.',
    failed: 'Không gửi được thông báo. Đồng hồ vẫn hoạt động.',
    muted: 'Bạn chưa bật thông báo. Đồng hồ vẫn hoạt động.',
    until: 'Kết thúc lúc',
    privatePause: 'Tiếp tục khi bạn sẵn sàng.',
    title: 'Chỉ tập trung vào một việc.',
    description: 'Đặt thời gian cho việc đang làm. Ý nghĩ chen ngang có thể ghi lại để xử lý sau.',
    sessionRunning: 'Đang tập trung',
    durationLocked: 'Hoàn thành hoặc đặt lại phiên để đổi thời lượng.',
    resetHint: 'Đặt lại xóa thời gian đã chạy, giữ việc, các ý ghi nhanh và ghi chú phiên.',
    resetQuestion: (time: string) => `Đặt lại và bỏ ${time} đã tập trung?`,
    resetKeep: 'Việc, ý đã lưu và ghi chú phiên vẫn được giữ.',
    resetDraft: 'Bạn sẽ mất bản nháp chưa lưu.',
    resetConfirm: 'Đặt lại',
    switchTitle: 'Đổi việc đang tập trung?',
    switchActive: 'Đồng hồ giữ nguyên tiến độ. Thời gian của phiên này sẽ được tính cho việc mới.',
    switchDraft: 'Đổi việc sẽ thay nội dung bạn đã nhập vào ô Việc đang làm.',
    keepTask: 'Giữ việc hiện tại',
    switchTask: 'Đổi việc',
    captures: {
      restored: 'Đã khôi phục ý vừa bỏ.',
      stale: 'Phiên đã thay đổi. Hãy kiểm tra lại các ý còn lại.',
      draft: 'Ý chưa lưu',
      draftHint: 'Lưu ý này vào phiên vừa xong trước khi tải lại hoặc đóng trang.',
      keepDraft: 'Lưu ý tưởng',
      dropDraft: 'Bỏ bản nháp',
      title: 'Ý đã ghi chờ xem lại',
      hint: 'Các ý này ở lại trong Tập trung đến khi bạn chuyển hoặc bỏ đi.',
      move: 'Chuyển vào ghi chú',
      discard: 'Bỏ ý này',
      moved: (date: string) => `Đã thêm vào ghi chú ngày ${date}.`,
      discarded: 'Đã bỏ ý này.',
      full: 'Ghi chú không đủ chỗ. Ý của bạn vẫn được giữ ở đây.',
      limit: 'Danh sách đã đầy. Hãy xóa một ý trước khi thêm ý mới.',
    },
    room: {
      title: 'Tập trung sâu',
      minimize: 'Thu nhỏ',
      runningTitle: 'Đang tập trung.',
      runningDescription: 'Chỉ một việc lúc này. Những việc khác có thể đợi.',
      pausedTitle: 'Đã tạm dừng.',
      pausedDescription: 'Nghỉ một chút. Tiếp tục khi bạn sẵn sàng.',
      completedTitle: 'Đã hoàn thành phiên.',
      completedDescription: 'Thời gian tập trung đã được lưu trên thiết bị này.',
      remaining: 'Thời gian còn lại',
      intentionFallback: 'Dành khoảng này cho một việc.',
      backToFocus: 'Trở về Tập trung',
      completeEarly: 'Hoàn thành sớm',
      reset: 'Đặt lại phiên',
      quickCapture: 'Ghi nhanh',
      expand: 'Trở lại phiên',
      minimizeHint: 'Thu nhỏ hoặc nhấn Esc. Bộ đếm giữ nguyên trạng thái.',
    },
    notifications: {
      runningTitle: 'Đang tập trung',
      runningBody: (intention: string, endTime: string) => `${intention} · Kết thúc lúc ${endTime}`,
      pausedTitle: 'Đã tạm dừng',
      pausedBody: (intention: string) => `${intention} · Mở Nook khi bạn sẵn sàng.`,
      completedTitle: 'Đã hoàn thành phiên tập trung',
      completedBody: (minutes: string) => `Đã lưu ${minutes} trên thiết bị.`,
      underOneMinute: 'dưới 1 phút',
    },
    timer: {
      title: 'Hẹn giờ tập trung',
      presetsLabel: 'Chọn thời lượng tập trung',
      remaining: (time: string) => `Còn ${time}`,
      intention: 'Việc đang làm',
      intentionPlaceholder: 'Bạn muốn hoàn thành điều gì trong phiên này?',
      start: 'Bắt đầu',
      pause: 'Tạm dừng',
      resume: 'Tiếp tục',
      reset: 'Đặt lại bộ hẹn giờ',
      status: (status: string) => `Bộ hẹn giờ đang ở trạng thái ${status}.`,
      ready: 'sẵn sàng',
      running: 'đang chạy',
      paused: 'tạm dừng',
    },
    distractions: {
      title: 'Để lại cho sau',
      description: 'Ghi nhanh rồi quay lại việc đang làm.',
      label: 'Ý nghĩ chen ngang',
      placeholder: 'Ghi lại để không phải nhớ',
      add: 'Ghi lại',
      remove: (thought: string) => `Xóa khỏi danh sách: ${thought}`,
      empty: 'Chưa có gì để lại cho sau.',
    },
    sessionNote: {
      title: 'Ghi chú phiên này',
      description: 'Đọc lại trong lịch sử phiên ở Nhịp tập trung.',
      label: 'Ghi chú của phiên',
      placeholder: 'Điều gì đã rõ hơn? Lần tới nên tiếp tục từ đâu?',
    },
    history: {
      title: '7 ngày tập trung',
      description: 'Thời gian của các phiên đã hoàn thành và lưu trên thiết bị này.',
      noSessions: 'Chưa có phiên',
      chartLabel: 'Số phút tập trung trong 7 ngày gần nhất',
      dayMinutes: (date: string, minutes: string) => `${date}: ${minutes}`,
      completed: (count: number) => `${count} phiên đã hoàn thành trong 7 ngày này.`,
      empty: 'Chưa có phiên tập trung nào hoàn thành trong 7 ngày gần đây.',
    },
  },
  notes: {
    today: 'Hôm nay',
    emptyToday: 'Trang hôm nay · chưa viết',
    written: 'Số ngày đã viết',
    clear: 'Xóa tìm kiếm',
    matches: 'Kết quả',
    notFound: 'Không có kết quả cho',
    insert: 'Chèn mẫu',
    append: 'Thêm vào cuối trang',
    morningHint: 'Chỉ chèn dàn ý, không thay đổi quỹ thời gian.',
    closingHint: 'Phần tổng kết nằm trên ô viết. Mẫu chỉ thêm câu hỏi.',
    openHint: 'Chỉ thêm câu hỏi, không tự tổng kết ngày.',
    full: 'Trang không đủ chỗ cho mẫu này. Ghi chú vẫn nguyên vẹn.',
    undone: 'Đã gỡ đoạn vừa chèn.',
    title: 'Mỗi ngày, một trang ghi chú.',
    description: 'Chọn ngày, ghi lại điều cần nhớ và tìm lại bất cứ lúc nào.',
    date: 'Ngày ghi chú',
    localNote: 'Ghi chú trên thiết bị',
    unsaved: 'Chưa lưu',
    dailyNote: (date: string) => `Ghi chú ngày ${date}`,
    placeholder: 'Viết một điều bạn sẽ muốn tìm lại.',
    saveNote: 'Nội dung được lưu trên thiết bị này.',
    reflection: 'Một dòng tổng kết ngày',
    reflectionTag: 'Tổng kết',
    reflectionOnly: 'Đã lưu tổng kết',
    archive: {
      title: 'Kho ghi chú',
      datedNotes: (count: number) => `${count} ghi chú theo ngày`,
      searchLabel: 'Tìm ghi chú',
      searchPlaceholder: 'Tìm theo ngày hoặc từ khóa',
      emptyNote: 'Ghi chú trống',
      noMatch: 'Không tìm thấy ghi chú phù hợp.',
      empty: 'Chưa có ghi chú theo ngày.',
    },
    templates: {
      title: 'Mẫu ghi chú',
      description: 'Mẫu chỉ tạo sẵn bố cục; Nook không tự viết hay gửi nội dung đi đâu.',
      morningPlan: {
        label: 'Chèn dàn ý buổi sáng',
        description: 'Ghi việc chính, việc hỗ trợ và những gì có thể để sau.',
        content: '## Kế hoạch đầu ngày\n\n**Việc chính**\n\n**Việc hỗ trợ**\n\n**Có thể để sau**\n',
      },
      closeDay: {
        label: 'Chèn câu hỏi cuối ngày',
        description: 'Ghi lại điều đã làm được, điều còn dang dở và điều có thể bỏ qua.',
        content: '## Tổng kết ngày\n\n**Điều đã làm được**\n\n**Điều còn dang dở**\n\n**Điều có thể bỏ qua**\n',
      },
      weeklyReflection: {
        label: 'Chèn câu hỏi nhìn lại tuần',
        description: (date: string) => `Bạn tự viết trên trang ${date}.`,
        content: '## Nhìn lại tuần\n\n**Điều đang tiến triển tốt**\n\n**Điều khiến mình quá tải**\n\n**Một thay đổi cho tuần tới**\n',
      },
    },
  },
  premium: {
    sectionLabel: (title?: string) => title ? `${title}, bản xem trước Premium` : 'Bản xem trước Premium',
    replan: {
      title: 'Xếp lại kế hoạch',
      description: 'Nook giải thích vì sao kế hoạch quá tải, rồi chuyển việc “Nếu còn thời gian” trước và việc hỗ trợ sau. Việc chính vẫn giữ nguyên.',
      overCapacity: (minutes: number) => `Kế hoạch hôm nay đang vượt ${minutes} phút. Nook không dùng lịch hay dữ liệu trên mạng.`,
      fits: 'Kế hoạch hiện vẫn nằm trong quỹ thời gian. Chưa cần xếp lại.',
      action: 'Xếp lại việc quá tải',
    },
    routine: {
      title: 'Điều chỉnh thói quen',
      shortcut: 'Điều chỉnh thói quen',
      description: 'Đặt mức tối thiểu cho từng thói quen. Lưu khi rời ô, chỉ trên thiết bị này.',
      minimumFor: (habit: string) => `Mức tối thiểu của ${habit}`,
      empty: 'Hãy thêm một thói quen trước khi đặt mức tối thiểu.',
    },
    profiles: {
      title: 'Chế độ tập trung',
      description: 'Chọn một thời lượng để dùng lại trên thiết bị này. Chặn ứng dụng và âm thanh ngoại tuyến sẽ có ở bản di động.',
      groupLabel: 'Các chế độ tập trung Premium',
      reset: 'Làm lại từ đầu',
      steady: 'Đều đặn',
      deep: 'Tập trung sâu',
      immersion: 'Đắm mình',
    },
  },
  dialogs: {
    energy: {
      low: { label: 'Hơi đuối', description: 'Giữ kế hoạch thật gọn.' },
      steady: { label: 'Vừa sức', description: 'Đủ cho một nhịp làm việc đều.' },
      bright: { label: 'Nhiều năng lượng', description: 'Có thể nhận một việc khó.' },
    },
    morning: {
      closeLabel: 'Đóng phần lên kế hoạch',
      kicker: 'Lên kế hoạch',
      title: 'Hôm nay có thể làm đến đâu?',
      description: 'Chọn mức năng lượng và quỹ thời gian thực tế trước khi xếp việc.',
      energyLegend: 'Hôm nay bạn thấy thế nào?',
      focusTime: 'Quỹ thời gian tập trung',
      minutes: 'phút',
      hint: 'Bạn có thể đổi sau.',
      cancel: 'Lúc khác',
      submit: 'Lên kế hoạch',
    },
    closeDay: {
      edit: 'Sửa tổng kết',
      editDescription: 'Thời điểm kết thúc ngày và danh sách việc vẫn giữ nguyên.',
      saveChanges: 'Lưu thay đổi',
      closeLabel: 'Đóng phần tổng kết ngày',
      kicker: 'Tổng kết ngày',
      title: 'Dừng lại một chút trước khi kết thúc ngày.',
      description: 'Ghi lại điều đáng nhớ rồi để phần còn lại sang ngày mai.',
      reflection: 'Một dòng cho hôm nay · tùy chọn',
      placeholder: 'Hôm nay, điều gì đáng nhớ?',
      hint: 'Xem lại phía trên ô viết của ngày hôm nay trong Ghi chú.',
      energyLegend: 'Cuối ngày, bạn thấy thế nào?',
      cancel: 'Chưa tổng kết',
      submit: 'Kết thúc hôm nay',
    },
    backup: {
      current: 'Đang có',
      incoming: 'Trong tệp',
      tasks: 'Công việc',
      habits: 'Thói quen',
      sessions: 'Phiên tập trung',
      pages: 'Trang đã viết',
      retry: 'Chọn tệp khác',
      undoHint: 'Chỉ hoàn tác được trong vài giây trước khi chỉnh sửa tiếp. Hãy xuất tệp để giữ bản sao lâu dài.',
      scope: 'Toàn bộ dữ liệu trên máy, gồm ghi chú và ý ghi nhanh',
      jump: 'Sao lưu',
      guide: 'Hướng dẫn',
      resetZone: 'Xóa dữ liệu trên máy',
      closeLabel: 'Đóng cài đặt',
      settingsKicker: 'Cài đặt',
      settingsTitle: 'Cài đặt Nook',
      settingsDescription: 'Đổi ngôn ngữ, xem lại phần hướng dẫn hoặc quản lý dữ liệu đang lưu trên thiết bị này.',
      kicker: 'Sao lưu dữ liệu',
      title: 'Dữ liệu nằm trong tay bạn.',
      description: 'Nook không dùng tài khoản và không đồng bộ lên đám mây. Bạn có thể tự xuất hoặc nhập tệp JSON; không có gì được tải lên.',
      privacyNote: 'Nên xuất một bản sao trước khi nhập tệp khác hoặc xóa dữ liệu trên thiết bị này.',
      exportTitle: 'Xuất dữ liệu',
      exportDescription: 'Lưu một bản sao dưới dạng tệp JSON.',
      importTitle: 'Nhập dữ liệu',
      importDescription: 'Tệp JSON của Nook · kiểm tra trước khi thay.',
      resetTitle: 'Bắt đầu lại trên thiết bị này',
      resetDescription: 'Xuất tệp trước nếu bạn muốn giữ lại dữ liệu.',
      resetAction: 'Xóa dữ liệu trên máy',
      languageTitle: 'Ngôn ngữ',
      languageDescription: 'Chọn ngôn ngữ hiển thị trong Nook.',
      replayTitle: 'Hướng dẫn ban đầu',
      replayDescription: 'Xem lại phần giới thiệu 3 bước. Dữ liệu hiện tại vẫn được giữ nguyên.',
      replayAction: 'Xem lại hướng dẫn',
    },
    quickActions: {
      plan: 'Lên kế hoạch',
      work: 'Thực hiện',
      end: 'Kết ngày',
      data: 'Dữ liệu',
      kicker: 'Thao tác nhanh',
      title: 'Bạn muốn làm gì tiếp?',
      openMorning: 'Lên kế hoạch hôm nay',
      reviewToday: 'Xem việc hôm nay',
      startFocus: 'Mở Tập trung',
      closeDay: 'Tổng kết ngày',
      backup: 'Dữ liệu và sao lưu',
    },
    importConfirm: {
      kicker: 'Kiểm tra tệp nhập',
      title: 'Thay dữ liệu hiện tại?',
      keep: 'Giữ dữ liệu hiện tại',
      replace: 'Nhập và thay dữ liệu',
    },
    resetConfirm: {
      kicker: 'Xóa dữ liệu',
      title: 'Xóa dữ liệu Nook trên thiết bị này?',
      description: 'Công việc, thói quen, các phiên và ghi chú trong trình duyệt này sẽ bị xóa.',
      undoHint: 'Bạn có vài giây để hoàn tác. Chỉnh sửa, tải lại hoặc rời trang sẽ kết thúc thời hạn này. Hãy xuất tệp trước nếu muốn giữ bản sao.',
      keep: 'Giữ dữ liệu hiện tại',
      reset: 'Xóa dữ liệu trên máy',
    },
  },
  footer: {
    privacy: 'Không tài khoản · không đám mây · không theo dõi',
    save: {
      loading: 'Đang kiểm tra nơi lưu dữ liệu…',
      saving: 'Đang lưu trên thiết bị…',
      saved: 'Đã lưu trên thiết bị',
      error: 'Không thể lưu · hãy xuất dữ liệu ngay',
    },
    quickActions: 'Ctrl/⌘ K · Thao tác nhanh',
  },
  messages: {
    readError: 'Nook không đọc được dữ liệu cũ và chưa ghi đè lên dữ liệu đó. Các thay đổi sẽ chưa được lưu cho đến khi bạn nhập bản sao hoặc đặt lại.',
    saveError: 'Nook không thể lưu trên thiết bị này. Hãy giữ trang này mở và xuất dữ liệu ngay.',
    focusComplete: 'Đã hoàn thành phiên tập trung và ghi lại thời gian thực tế.',
    focusNotificationUnavailable: 'Hãy cài Nook và cho phép thông báo trong cài đặt thiết bị để nhận nhắc nhở tập trung.',
    anchorSet: (movedPrevious: boolean) => movedPrevious
      ? 'Đã chọn việc chính mới. Việc chính trước đó được chuyển sang việc hỗ trợ.'
      : 'Đã chọn việc chính cho hôm nay.',
    anchorReady: 'Việc chính hiện ở mục “Việc nên làm tiếp” trên Trang chủ.',
    taskAdded: 'Đã thêm việc vào hôm nay.',
    taskRepeated: 'Đã thêm lại việc vào hôm nay.',
    undoExpired: 'Đã giữ các chỉnh sửa mới. Không thể hoàn tác thao tác này nữa.',
    taskRestored: 'Đã khôi phục việc.',
    taskRemoved: 'Đã xóa việc. Bạn có thể hoàn tác trong vài giây.',
    morningSaved: 'Đã lưu kế hoạch hôm nay trên thiết bị này.',
    morningNextAnchor: 'Đã lưu quỹ thời gian hôm nay.',
    dayClosed: 'Đã tổng kết hôm nay. Bạn không cần làm thêm gì nữa.',
    reflectionUpdated: 'Đã cập nhật tổng kết.',
    habitAdded: 'Đã thêm thói quen và mức tối thiểu.',
    alreadyFits: 'Kế hoạch hiện vẫn nằm trong quỹ thời gian.',
    anchorOverload: 'Phần vượt thời gian nằm ở việc chính. Nook sẽ không tự chuyển việc này nếu bạn chưa chọn.',
    previousPlanRestored: 'Đã khôi phục kế hoạch ngày trước đó.',
    replanMoved: (count: number) => `Đã chuyển ${count} việc sang ngày mai.`,
    templateAdded: 'Đã chèn mẫu vào ghi chú.',
    backupExported: 'Đã bắt đầu tải tệp JSON.',
    invalidBackup: 'Tệp không hợp lệ. Dữ liệu chưa thay đổi. Hãy chọn tệp JSON đã xuất từ Nook.',
    previousDataRestored: 'Đã khôi phục dữ liệu trước đó.',
    backupImported: 'Đã nhập dữ liệu. Bạn có thể hoàn tác trong vài giây.',
    dataReset: 'Đã xóa dữ liệu Nook trên thiết bị. Bạn có thể hoàn tác trong vài giây.',
  },
} as const satisfies NookCopy;

export const nookCopy: Readonly<Record<Language, NookCopy>> = {
  en: englishCopy,
  vi: vietnameseCopy,
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string'
    && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export function normalizeLanguage(value: unknown): Language {
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

export function languageFromLocale(locale: string | null | undefined): Language {
  return locale?.trim().toLowerCase().startsWith('vi') ? 'vi' : DEFAULT_LANGUAGE;
}

export function getNookCopy(language: Language = DEFAULT_LANGUAGE): NookCopy {
  return nookCopy[language];
}

export type NookDateStyle = 'long' | 'archive' | 'weekdayShort' | 'compact';

export type PluralForms = Readonly<{
  one: string;
  other: string;
  zero?: string;
}>;

export type NookI18n = {
  language: Language;
  locale: string;
  copy: NookCopy;
  formatDate: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  formatDayKey: (dayKey: string, style?: NookDateStyle) => string;
  formatMinutes: (minutes: number) => string;
  formatSessionMinutes: (minutes: number) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  plural: (count: number, forms: PluralForms) => string;
  formatCount: (count: number, forms: PluralForms) => string;
};

function parseDayKey(dayKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const value = new Date(year, month - 1, day, 12);
  return value.getFullYear() === year
    && value.getMonth() === month - 1
    && value.getDate() === day
    ? value
    : null;
}

function dateValue(value: Date | string | number): Date | null {
  if (typeof value === 'string') {
    const dayKey = parseDayKey(value);
    if (dayKey) return dayKey;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function createNookI18n(language: Language): NookI18n {
  const locale = LANGUAGE_LOCALES[language];
  const copy = getNookCopy(language);
  const numberFormatters = new Map<string, Intl.NumberFormat>();
  const dateFormatters = new Map<string, Intl.DateTimeFormat>();
  const optionsKey = (options: object | undefined) => JSON.stringify(options ?? {});
  const numberFormatter = (options?: Intl.NumberFormatOptions) => {
    const key = optionsKey(options);
    const cached = numberFormatters.get(key);
    if (cached) return cached;
    const formatter = new Intl.NumberFormat(locale, options);
    numberFormatters.set(key, formatter);
    return formatter;
  };
  const dateFormatter = (options?: Intl.DateTimeFormatOptions) => {
    const key = optionsKey(options);
    const cached = dateFormatters.get(key);
    if (cached) return cached;
    const formatter = new Intl.DateTimeFormat(locale, options);
    dateFormatters.set(key, formatter);
    return formatter;
  };
  const formatNumber = (value: number, options?: Intl.NumberFormatOptions) => (
    numberFormatter(options).format(value)
  );
  const pluralRules = new Intl.PluralRules(locale);
  const plural = (count: number, forms: PluralForms) => {
    if (count === 0 && forms.zero) return forms.zero;
    return pluralRules.select(count) === 'one' ? forms.one : forms.other;
  };

  return {
    language,
    locale,
    copy,
    formatDate(value, options = { weekday: 'long', month: 'long', day: 'numeric' }) {
      const date = dateValue(value);
      return date ? dateFormatter(options).format(date) : String(value);
    },
    formatDayKey(dayKey, style = 'long') {
      const date = parseDayKey(dayKey);
      if (!date) return dayKey;
      if (style === 'compact') {
        return dateFormatter({ month: language === 'vi' ? 'numeric' : 'short', day: 'numeric' }).format(date);
      }
      const options: Intl.DateTimeFormatOptions = style === 'archive'
        ? { year: 'numeric', month: 'short', day: 'numeric' }
        : style === 'weekdayShort'
          ? { weekday: 'short' }
          : { weekday: 'long', month: 'long', day: 'numeric' };
      return dateFormatter(options).format(date);
    },
    formatSessionMinutes(minutes) {
      return minutes > 0 && minutes < 1 ? copy.focus.notifications.underOneMinute
        : `${formatNumber(minutes, { maximumFractionDigits: 2 })} ${copy.common.units.minuteShort}`;
    },
    formatMinutes(minutes) {
      const rounded = Math.max(0, Math.round(minutes));
      return `${formatNumber(rounded)} ${copy.common.units.minuteShort}`;
    },
    formatNumber,
    plural,
    formatCount(count, forms) {
      return `${formatNumber(count)} ${plural(count, forms)}`;
    },
  };
}

const NookI18nContext = createContext<NookI18n | null>(null);

export type NookI18nProviderProps = {
  children: ReactNode;
  language?: Language;
};

export function NookI18nProvider({ children, language = DEFAULT_LANGUAGE }: NookI18nProviderProps) {
  const value = useMemo(() => createNookI18n(language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return <NookI18nContext.Provider value={value}>{children}</NookI18nContext.Provider>;
}

export function useNookI18n(): NookI18n {
  const context = useContext(NookI18nContext);
  if (!context) throw new Error('useNookI18n must be used inside NookI18nProvider.');
  return context;
}
