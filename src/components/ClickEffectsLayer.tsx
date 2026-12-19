import { useEffect, useRef, useState } from 'react';
import { getLastSoundEffectAt, playSoundEffect } from '../utils/audio';
import { getLastHapticAt, triggerHaptic } from '../utils/haptics';

interface ClickEffectsLayerProps {
  soundEnabled: boolean;
  uiSoundsEnabled: boolean;
  hapticsEnabled: boolean;
}

interface ClickRipple {
  id: number;
  x: number;
  y: number;
  interactive: boolean;
  tone: 'primary' | 'secondary' | 'tertiary';
}

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="tab"], [role="switch"], [role="menuitemradio"], .fovea-control';

const SPARK_ANGLES = [0, 90, 180, 270];

export function ClickEffectsLayer({
  soundEnabled,
  uiSoundsEnabled,
  hapticsEnabled,
}: ClickEffectsLayerProps) {
  const [ripples, setRipples] = useState<ClickRipple[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Set<number>>(new Set());
  const pressedElRef = useRef<Element | null>(null);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const clearPressed = () => {
      if (pressedElRef.current) {
        pressedElRef.current.classList.remove('fovea-touch-pressed');
        pressedElRef.current = null;
      }
    };

    const spawnRipple = (x: number, y: number, interactive: boolean) => {
      if (reducedMotion) return;
      const id = nextIdRef.current++;
      const tones: Array<'primary' | 'secondary' | 'tertiary'> = [
        'primary',
        'secondary',
        'tertiary',
      ];
      const tone = interactive ? tones[id % 2] : tones[id % 3];

      setRipples((prev) => [...prev.slice(-7), { id, x, y, interactive, tone }]);

      const timer = window.setTimeout(() => {
        timersRef.current.delete(timer);
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 450);
      timersRef.current.add(timer);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as Element | null;
      const interactiveEl = target?.closest(INTERACTIVE_SELECTOR) ?? null;
      const isInteractive = Boolean(
        interactiveEl && !(interactiveEl as HTMLButtonElement).disabled
      );

      if (isInteractive && interactiveEl) {
        clearPressed();
        interactiveEl.classList.add('fovea-touch-pressed');
        pressedElRef.current = interactiveEl;

        if (hapticsEnabled) {
          triggerHaptic('tap', true);
        }
      }

      spawnRipple(e.clientX, e.clientY, isInteractive);
    };

    const handlePointerUpOrCancel = () => {
      if (!pressedElRef.current) return;
      const el = pressedElRef.current;
      // Hold pressed feedback briefly so fast mobile taps remain visibly crisp
      const releaseTimer = window.setTimeout(() => {
        timersRef.current.delete(releaseTimer);
        el.classList.remove('fovea-touch-pressed');
        if (pressedElRef.current === el) pressedElRef.current = null;
      }, 85);
      timersRef.current.add(releaseTimer);
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const interactiveEl = target?.closest(INTERACTIVE_SELECTOR) ?? null;
      if (!interactiveEl || (interactiveEl as HTMLButtonElement).disabled) return;

      const clickStartedAt = Date.now();
      const actionTimer = window.setTimeout(() => {
        timersRef.current.delete(actionTimer);
        // Play subtle click sound only if the element's handler didn't trigger a dedicated sound
        if (soundEnabled && uiSoundsEnabled && getLastSoundEffectAt() < clickStartedAt) {
          playSoundEffect('tap');
        }
        // Keyboard-activated clicks (no pointerdown) still receive haptic feedback
        if (hapticsEnabled && getLastHapticAt() < clickStartedAt - 350) {
          triggerHaptic('tap', true);
        }
      }, 24);
      timersRef.current.add(actionTimer);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUpOrCancel, { passive: true });
    window.addEventListener('pointercancel', handlePointerUpOrCancel, { passive: true });
    window.addEventListener('click', handleClick, { passive: true });

    return () => {
      clearPressed();
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUpOrCancel);
      window.removeEventListener('pointercancel', handlePointerUpOrCancel);
      window.removeEventListener('click', handleClick);
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current.clear();
    };
  }, [soundEnabled, uiSoundsEnabled, hapticsEnabled]);

  if (ripples.length === 0) return null;

  return (
    <div
      data-testid="click-effects-layer"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {ripples.map((r) => {
        const colorVar =
          r.tone === 'secondary'
            ? 'var(--secondary)'
            : r.tone === 'tertiary'
              ? 'var(--tertiary)'
              : 'var(--primary)';
        const size = r.interactive ? 48 : 28;
        return (
          <span
            key={r.id}
            style={{
              position: 'fixed',
              left: r.x,
              top: r.y,
              width: size,
              height: size,
              marginLeft: -size / 2,
              marginTop: -size / 2,
            }}
          >
            <span
              className={r.interactive ? 'fovea-click-ring' : 'fovea-click-ring-soft'}
              style={{ borderColor: colorVar }}
            />
            {r.interactive && (
              <>
                <span
                  className="fovea-click-ring-echo"
                  style={{ borderColor: colorVar }}
                />
                <span
                  className="fovea-click-glow"
                  style={{ backgroundColor: colorVar }}
                />
                {SPARK_ANGLES.map((deg) => (
                  <span
                    key={deg}
                    className="fovea-click-spark"
                    style={{
                      backgroundColor: colorVar,
                      ['--spark-rot' as string]: `${deg + 45}deg`,
                    }}
                  />
                ))}
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}
