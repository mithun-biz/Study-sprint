import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasSeenIntroTour,
  INTRO_TOUR_STEPS,
  INTRO_TOUR_STORAGE_KEY,
  markIntroTourSeen,
  shouldAutoShowIntroTour,
} from './introTour';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('intro tour auto-shows only once on a fresh device when enabled, then never on reload', () => {
  const store = createMemoryStorage();
  assert.equal(hasSeenIntroTour(store), false);
  assert.equal(shouldAutoShowIntroTour(true, store), true);

  markIntroTourSeen(store);
  assert.equal(store.getItem(INTRO_TOUR_STORAGE_KEY), '1');
  assert.equal(hasSeenIntroTour(store), true);
  assert.equal(shouldAutoShowIntroTour(true, store), false);
});

test('intro tour does not auto-show if introBotEnabled is toggled off', () => {
  const store = createMemoryStorage();
  assert.equal(shouldAutoShowIntroTour(false, store), false);
});

test('intro tour safely falls back to seen when storage is unavailable', () => {
  assert.equal(hasSeenIntroTour(null), true);
  assert.equal(shouldAutoShowIntroTour(true, null), false);
  markIntroTourSeen(null);
});

test('intro tour steps cover all key Study Sprint views cleanly', () => {
  assert.ok(INTRO_TOUR_STEPS.length >= 5);
  const views = new Set(INTRO_TOUR_STEPS.map((s) => s.view));
  assert.equal(views.has('dashboard'), true);
  assert.equal(views.has('history'), true);
  assert.equal(views.has('timer'), true);
  assert.equal(views.has('exams'), true);
  assert.equal(views.has('settings'), true);
});
