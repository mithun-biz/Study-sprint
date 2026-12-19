import { NavView } from '../types/fovea';

export const INTRO_TOUR_STORAGE_KEY = 'study_sprint_v1_intro_tour_seen';
const LEGACY_INTRO_TOUR_STORAGE_KEY = 'fovea_v1_intro_tour_seen';

export interface IntroTourStep {
  id: string;
  badge: string;
  title: string;
  description: string;
  tip: string;
  view: NavView;
  highlightFloatingBot?: boolean;
}

export const INTRO_TOUR_STEPS: IntroTourStep[] = [
  {
    id: 'dashboard',
    badge: 'Dashboard Overview',
    title: 'Your Offline Study Command Center',
    description:
      'See rolling 7-day focus time, weekly goal pacing, your active study streak flame, smart revision alerts, and subject confidence charts—all computed locally with zero servers.',
    tip: 'Use the chart range pills (7d, 30d, Year, All Time) to inspect long-term balance.',
    view: 'dashboard',
  },
  {
    id: 'logging',
    badge: 'Fast Logging',
    title: 'Log Study Blocks in Seconds',
    description:
      'Tap Log Session anytime to pick a subject, dial minutes on the quick preset chips or scrollable wheel, and rate your 1–5 confidence so Study Sprint knows what needs revision next.',
    tip: 'Low-confidence topics automatically surface in Weakest Subject and Smart Alerts.',
    view: 'dashboard',
  },
  {
    id: 'history',
    badge: 'Study History',
    title: 'Search, Filter & Edit Past Sessions',
    description:
      'Browse every logged session newest-first, filter simultaneously by subject, confidence, and custom date ranges, or delete with a 5-second undo bar.',
    tip: 'All records stay saved in your browser so refreshing never loses progress.',
    view: 'history',
  },
  {
    id: 'timer',
    badge: 'Focus Timer',
    title: 'Flip Clock & Strict Focus Guard',
    description:
      'Run customizable Pomodoro cycles with a split-flap flip clock, synthesized offline ambient soundscapes, and an optional Strict Focus Guard that catches tab-switching.',
    tip: 'Completed sessions pre-fill the Log Modal automatically when the timer ends.',
    view: 'timer',
  },
  {
    id: 'exams',
    badge: 'Exams & Pacing',
    title: 'Exam Countdowns & Daily Targets',
    description:
      'Add upcoming exams with target study hours to track live countdowns and see exactly how much daily pace is needed before exam day.',
    tip: 'Exam urgency automatically feeds your Smart Alerts and revision priorities.',
    view: 'exams',
  },
  {
    id: 'assistant-and-themes',
    badge: 'StudyBot & Studio Controls',
    title: 'Floating Assistant, Themes & Audio',
    description:
      'Tap the floating brain icon in the bottom-right corner on any screen to ask StudyBot for timed study plans or topic insights offline. Customize themes, haptics, and Web Audio soundscapes here in Settings.',
    tip: 'Look at the bottom-right corner anytime to summon StudyBot without leaving your page.',
    view: 'settings',
    highlightFloatingBot: true,
  },
];

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

function resolveStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function hasSeenIntroTour(storage?: ReadableStorage | null): boolean {
  const store = storage === undefined ? resolveStorage() : storage;
  if (!store) return true;
  try {
    return (
      store.getItem(INTRO_TOUR_STORAGE_KEY) === '1' ||
      store.getItem(LEGACY_INTRO_TOUR_STORAGE_KEY) === '1'
    );
  } catch {
    return true;
  }
}

export function shouldAutoShowIntroTour(
  introBotEnabled: boolean,
  storage?: ReadableStorage | null
): boolean {
  if (!introBotEnabled) return false;
  return !hasSeenIntroTour(storage);
}

export function markIntroTourSeen(storage?: WritableStorage | null): void {
  const store = storage === undefined ? resolveStorage() : storage;
  if (!store) return;
  try {
    store.setItem(INTRO_TOUR_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or restricted context errors cleanly
  }
}
