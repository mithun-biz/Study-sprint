export type HapticPattern = 'tap' | 'tick' | 'toggle' | 'success' | 'warning' | 'delete';

const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 9,
  tick: 5,
  toggle: [10, 22, 12],
  success: [12, 28, 18, 28, 24],
  warning: [24, 38, 24],
  delete: [18, 24, 10],
};

let lastHapticAt = 0;

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function getLastHapticAt(): number {
  return lastHapticAt;
}

export function triggerHaptic(pattern: HapticPattern = 'tap', enabled = true): boolean {
  if (!enabled) return false;
  if (typeof window !== 'undefined' && window.matchMedia) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
  }
  if (!isHapticsSupported()) return false;

  try {
    lastHapticAt = Date.now();
    return navigator.vibrate(HAPTIC_PATTERNS[pattern]);
  } catch {
    return false;
  }
}
