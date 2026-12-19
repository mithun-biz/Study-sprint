import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconClockPlay,
  IconCloudRain,
  IconFlame,
  IconHeadphones,
  IconMaximize,
  IconMinimize,
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconPlus,
  IconRefresh,
  IconRipple,
  IconShieldCheck,
  IconShieldLock,
  IconVolumeOff,
  IconWaveSine,
} from '@tabler/icons-react';
import type { IconProps } from '@tabler/icons-react';
import { AmbientSoundId, SessionModalPrefill, UserSettings } from '../types/fovea';
import { AMBIENT_SOUNDS, playChime, playSoundEffect, triggerBrowserNotification } from '../utils/audio';
import { getCurrentTime24h, getTodayLocal } from '../utils/dateUtils';
import { triggerHaptic } from '../utils/haptics';
import { ThemeIcon } from './ThemeIcon';

type TimerMode = 'pomodoro' | 'timer' | 'stopwatch';
type PomodoroPhase = 'focus' | 'break';

interface FocusTimerViewProps {
  subjects: string[];
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onLogFromTimer: (prefill: SessionModalPrefill) => void;
}

const SOUND_ICONS: Record<AmbientSoundId, React.ComponentType<IconProps>> = {
  off: IconVolumeOff,
  rain: IconCloudRain,
  brown: IconWaveSine,
  fireplace: IconFlame,
  waves: IconRipple,
  drone: IconMusic,
};

function splitClockParts(totalSeconds: number): {
  showHours: boolean;
  hh: string;
  mm: string;
  ss: string;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return {
    showHours: h > 0,
    hh: String(h).padStart(2, '0'),
    mm: String(m).padStart(2, '0'),
    ss: String(s).padStart(2, '0'),
  };
}

function FlipCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flip-digit-card flex h-24 w-24 items-center justify-center sm:h-32 sm:w-32">
        <span
          key={value}
          className="flip-tick font-mono-num text-4xl font-bold tracking-tight sm:text-6xl"
          style={{ color: 'var(--text-primary)' }}
        >
          {value}
        </span>
      </div>
      <span className="font-mono-num text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
        {label}
      </span>
    </div>
  );
}

export function FocusTimerView({
  subjects,
  settings,
  onUpdateSettings,
  onLogFromTimer,
}: FocusTimerViewProps) {
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>('focus');
  const [customTimerMinutes, setCustomTimerMinutes] = useState('30');
  const [selectedSubject, setSelectedSubject] = useState(subjects[0] ?? 'Maths');
  const [topic, setTopic] = useState('');

  const [strictFocus, setStrictFocus] = useState(settings.strictFocusDefault);
  const [strictOverlayActive, setStrictOverlayActive] = useState(false);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [switchBanner, setSwitchBanner] = useState<string | null>(null);
  const [abortedModal, setAbortedModal] = useState<{ elapsedMinutes: number; startTime: string } | null>(
    null
  );
  const [completedBanner, setCompletedBanner] = useState<{
    elapsedMinutes: number;
    startTime: string;
    label: string;
  } | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  // Date.now()-anchored timing refs (drift-proof across background tabs)
  const runStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const sessionStartClockRef = useRef<string>(getCurrentTime24h());

  const targetSeconds =
    mode === 'pomodoro'
      ? (pomodoroPhase === 'focus'
          ? settings.pomodoroFocusMinutes
          : settings.pomodoroBreakMinutes) * 60
      : mode === 'timer'
        ? Math.max(1, Math.min(240, Math.round(Number(customTimerMinutes) || 25))) * 60
        : 0;

  const displaySeconds =
    mode === 'stopwatch'
      ? Math.floor(elapsedMs / 1000)
      : Math.max(0, Math.ceil((targetSeconds * 1000 - elapsedMs) / 1000));

  const exitFullscreenSafe = useCallback(() => {
    setStrictOverlayActive(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => undefined);
      }
    } catch {
      // Ignore iframe fullscreen restrictions
    }
  }, []);

  const enterStrictModeOverlay = useCallback(() => {
    setStrictOverlayActive(true);
    try {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {
          // Automatic fallback: full-viewport overlay stays active
        });
      }
    } catch {
      // Automatic fallback: full-viewport overlay stays active
    }
  }, []);

  const resetClock = useCallback(
    (nextMode?: TimerMode, nextPhase?: PomodoroPhase) => {
      setIsRunning(false);
      runStartMsRef.current = null;
      accumulatedMsRef.current = 0;
      setElapsedMs(0);
      setTabSwitches(0);
      setSwitchBanner(null);
      setCompletedBanner(null);
      if (nextMode) setMode(nextMode);
      if (nextPhase) setPomodoroPhase(nextPhase);
      exitFullscreenSafe();
    },
    [exitFullscreenSafe]
  );

  // Tick loop anchored to Date.now()
  useEffect(() => {
    if (!isRunning) return;

    const tick = () => {
      if (runStartMsRef.current === null) return;
      const nowElapsed = accumulatedMsRef.current + (Date.now() - runStartMsRef.current);

      if (mode !== 'stopwatch' && nowElapsed >= targetSeconds * 1000) {
        // Completed countdown
        accumulatedMsRef.current = targetSeconds * 1000;
        runStartMsRef.current = null;
        setElapsedMs(targetSeconds * 1000);
        setIsRunning(false);
        exitFullscreenSafe();

        if (settings.soundEnabled) playChime('complete');
        if (settings.hapticsEnabled) triggerHaptic('success', true);

        const minsCompleted = Math.max(1, Math.round(targetSeconds / 60));
        const label =
          mode === 'pomodoro'
            ? pomodoroPhase === 'focus'
              ? `Pomodoro focus complete (${minsCompleted}m)`
              : `Break complete (${minsCompleted}m)`
            : `Timer complete (${minsCompleted}m)`;

        if (settings.notificationsEnabled) {
          triggerBrowserNotification('Study Sprint Focus Timer', `${label} — ready to log your session.`);
        }

        if (mode === 'pomodoro' && pomodoroPhase === 'break') {
          setCompletedBanner({
            elapsedMinutes: minsCompleted,
            startTime: sessionStartClockRef.current,
            label,
          });
        } else {
          setCompletedBanner({
            elapsedMinutes: minsCompleted,
            startTime: sessionStartClockRef.current,
            label,
          });
        }
        return;
      }

      setElapsedMs(nowElapsed);
    };

    const interval = window.setInterval(tick, 250);
    tick();
    return () => window.clearInterval(interval);
  }, [
    isRunning,
    mode,
    pomodoroPhase,
    targetSeconds,
    settings.soundEnabled,
    settings.hapticsEnabled,
    settings.notificationsEnabled,
    exitFullscreenSafe,
  ]);

  // Strict Focus tab-switch integrity tracking via document.visibilitychange ONLY
  useEffect(() => {
    if (!isRunning || !strictFocus) return;

    const handleVisibilityChange = () => {
      if (!document.hidden) return;

      setTabSwitches((prev) => {
        const next = prev + 1;
        if (settings.soundEnabled) playChime('warning');
        if (settings.hapticsEnabled) triggerHaptic('warning', true);

        if (next === 1) {
          setSwitchBanner('Tab switch 1/3 detected — stay inside Study Sprint to protect your focus block.');
        } else if (next === 2) {
          setSwitchBanner('Final warning (2/3): One more tab switch will stop your timer!');
        } else if (next >= 3) {
          // Stop timer and open 3-switch modal
          const verifiedMs =
            runStartMsRef.current !== null
              ? accumulatedMsRef.current + (Date.now() - runStartMsRef.current)
              : accumulatedMsRef.current;
          setIsRunning(false);
          runStartMsRef.current = null;
          accumulatedMsRef.current = 0;
          setElapsedMs(0);
          setSwitchBanner(null);
          exitFullscreenSafe();
          setAbortedModal({
            elapsedMinutes: Math.max(1, Math.round(verifiedMs / 60000)),
            startTime: sessionStartClockRef.current,
          });
        }
        return next;
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning, strictFocus, settings.soundEnabled, settings.hapticsEnabled, exitFullscreenSafe]);

  const handleStart = () => {
    setCompletedBanner(null);
    if (accumulatedMsRef.current === 0) {
      sessionStartClockRef.current = getCurrentTime24h();
      setTabSwitches(0);
      setSwitchBanner(null);
    }
    runStartMsRef.current = Date.now();
    setIsRunning(true);
    if (settings.soundEnabled) playSoundEffect('start');
    if (settings.hapticsEnabled) triggerHaptic('toggle', true);
    if (strictFocus) {
      enterStrictModeOverlay();
    }
  };

  const handlePause = () => {
    if (runStartMsRef.current !== null) {
      accumulatedMsRef.current += Date.now() - runStartMsRef.current;
      runStartMsRef.current = null;
      setElapsedMs(accumulatedMsRef.current);
    }
    setIsRunning(false);
    if (settings.soundEnabled) playSoundEffect('pause');
    if (settings.hapticsEnabled) triggerHaptic('tap', true);
  };

  const handleFinishAndLog = () => {
    const totalMs =
      runStartMsRef.current !== null
        ? accumulatedMsRef.current + (Date.now() - runStartMsRef.current)
        : accumulatedMsRef.current;
    const mins = Math.max(1, Math.round(totalMs / 60000));
    resetClock();
    onLogFromTimer({
      date: getTodayLocal(),
      startTime: sessionStartClockRef.current,
      subject: selectedSubject,
      topic: topic.trim() || undefined,
      minutes: mins,
      fromFocusTimer: true,
    });
  };

  const clock = splitClockParts(displaySeconds);
  const progressPct =
    mode === 'stopwatch'
      ? 0
      : targetSeconds > 0
        ? Math.min(100, Math.round((elapsedMs / (targetSeconds * 1000)) * 100))
        : 0;

  const timerBody = (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center space-y-6">
      {/* Mode Switcher (hidden while strict overlay active) */}
      {!strictOverlayActive && (
        <div
          className="flex flex-wrap items-center justify-center gap-1 p-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-control)',
          }}
          role="tablist"
          aria-label="Focus timer mode"
        >
          {(
            [
              { id: 'pomodoro', label: 'Pomodoro' },
              { id: 'timer', label: 'Timer' },
              { id: 'stopwatch', label: 'Stopwatch' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => resetClock(tab.id, 'focus')}
                className="fovea-control fovea-focus-ring h-10 px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: active ? 'var(--primary)' : 'transparent',
                  color: active ? 'var(--on-primary)' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Pomodoro Phase / Timer Presets */}
      {!strictOverlayActive && mode === 'pomodoro' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => resetClock('pomodoro', 'focus')}
            className="fovea-control h-9 px-3.5 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: pomodoroPhase === 'focus' ? 'var(--secondary-soft)' : 'transparent',
              color: pomodoroPhase === 'focus' ? 'var(--secondary)' : 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Focus · {settings.pomodoroFocusMinutes}m
          </button>
          <button
            type="button"
            onClick={() => resetClock('pomodoro', 'break')}
            className="fovea-control h-9 px-3.5 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: pomodoroPhase === 'break' ? 'var(--tertiary-soft)' : 'transparent',
              color: pomodoroPhase === 'break' ? 'var(--tertiary)' : 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Break · {settings.pomodoroBreakMinutes}m
          </button>
        </div>
      )}

      {!strictOverlayActive && mode === 'timer' && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {[15, 25, 45, 60].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setCustomTimerMinutes(String(m));
                resetClock('timer');
              }}
              className="fovea-control font-mono-num h-9 px-3 text-xs font-semibold"
              style={{
                backgroundColor:
                  Number(customTimerMinutes) === m ? 'var(--secondary)' : 'var(--bg-surface)',
                color:
                  Number(customTimerMinutes) === m ? 'var(--on-secondary)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {m}m
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <label htmlFor="custom-timer-minutes" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Custom:
            </label>
            <input
              id="custom-timer-minutes"
              type="number"
              min={1}
              max={240}
              value={customTimerMinutes}
              onChange={(e) => {
                setCustomTimerMinutes(e.target.value);
                if (!isRunning) {
                  accumulatedMsRef.current = 0;
                  setElapsedMs(0);
                }
              }}
              className="fovea-input font-mono-num h-9 w-20 px-2.5 text-xs font-semibold"
            />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              min
            </span>
          </div>
        </div>
      )}

      {/* Strict Focus Warning Banner */}
      {switchBanner && (
        <div
          role="alert"
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: tabSwitches >= 2 ? 'var(--danger-soft)' : 'var(--tertiary-soft)',
            color: tabSwitches >= 2 ? 'var(--danger)' : 'var(--tertiary)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <ThemeIcon
            icon={IconAlertTriangle}
            size={20}
            tone={tabSwitches >= 2 ? 'danger' : 'tertiary'}
            duotone
          />
          <span>{switchBanner}</span>
        </div>
      )}

      {/* Flip Clock Display */}
      <div className="fovea-surface flex w-full flex-col items-center p-6 sm:p-10">
        <div className="mb-5 flex w-full items-center justify-between text-xs">
          <span className="font-mono-num font-semibold" style={{ color: 'var(--primary)' }}>
            {selectedSubject}
            {topic.trim() ? ` · ${topic.trim()}` : ''}
          </span>
          {strictFocus && (
            <span
              className="font-mono-num inline-flex items-center gap-1.5 font-semibold"
              style={{ color: tabSwitches > 0 ? 'var(--tertiary)' : 'var(--secondary)' }}
            >
              <ThemeIcon
                icon={tabSwitches > 0 ? IconShieldLock : IconShieldCheck}
                size={15}
                tone={tabSwitches > 0 ? 'tertiary' : 'secondary'}
              />
              {tabSwitches} / 3 switches
            </span>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 sm:gap-5" aria-live="off">
          {clock.showHours && (
            <>
              <FlipCard value={clock.hh} label="HOURS" />
              <span
                className="font-mono-num -mt-6 text-3xl font-bold sm:text-5xl"
                style={{ color: 'var(--primary)' }}
              >
                :
              </span>
            </>
          )}
          <FlipCard value={clock.mm} label="MINUTES" />
          <span
            className="font-mono-num -mt-6 text-3xl font-bold sm:text-5xl"
            style={{ color: 'var(--primary)' }}
          >
            :
          </span>
          <FlipCard value={clock.ss} label="SECONDS" />
        </div>

        {mode !== 'stopwatch' && (
          <div className="mt-7 w-full max-w-md">
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--primary-soft)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, var(--primary), var(--secondary))',
                }}
              />
            </div>
          </div>
        )}

        {/* Primary Controls */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {!isRunning ? (
            <button
              type="button"
              onClick={handleStart}
              className="fovea-control fovea-focus-ring inline-flex h-12 items-center gap-2 px-7 text-sm font-semibold whitespace-nowrap"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              <ThemeIcon icon={IconPlayerPlay} size={18} tone="on-primary" />
              {elapsedMs > 0 ? 'Resume' : 'Start Focus'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePause}
              className="fovea-control fovea-focus-ring inline-flex h-12 items-center gap-2 px-7 text-sm font-semibold whitespace-nowrap"
              style={{ backgroundColor: 'var(--secondary)', color: 'var(--on-secondary)' }}
            >
              <ThemeIcon icon={IconPlayerPause} size={18} tone="on-primary" />
              Pause
            </button>
          )}

          <button
            type="button"
            onClick={() => resetClock()}
            className="fovea-control fovea-focus-ring inline-flex h-12 items-center gap-2 px-4 text-sm font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ThemeIcon icon={IconRefresh} size={17} tone="muted" />
            Reset
          </button>

          {elapsedMs >= 5000 && (
            <button
              type="button"
              onClick={handleFinishAndLog}
              className="fovea-control fovea-focus-ring inline-flex h-12 items-center gap-2 px-5 text-sm font-semibold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--tertiary-soft)',
                color: 'var(--tertiary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <ThemeIcon icon={IconPlayerStop} size={17} tone="tertiary" />
              Finish &amp; Log
            </button>
          )}
        </div>

        {/* Inline Offline Focus Soundscape Selector */}
        <div
          className="mt-7 w-full pt-5"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <ThemeIcon
                icon={IconHeadphones}
                size={15}
                tone={settings.soundEnabled && settings.ambientSound !== 'off' ? 'secondary' : 'muted'}
              />
              Focus Soundscape
              {settings.soundEnabled && settings.ambientSound !== 'off' && (
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--secondary)' }}>
                  · {AMBIENT_SOUNDS.find((s) => s.id === settings.ambientSound)?.label}
                </span>
              )}
            </span>

            {settings.soundEnabled && settings.ambientSound !== 'off' && (
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {Math.round(settings.ambientVolume * 100)}%
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={settings.ambientVolume}
                  aria-label="Focus soundscape volume"
                  onChange={(e) => onUpdateSettings({ ambientVolume: Number(e.target.value) })}
                  className="w-24 accent-[var(--secondary)]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {AMBIENT_SOUNDS.map((sound) => {
              const active = settings.soundEnabled && settings.ambientSound === sound.id;
              const SoundIcon = SOUND_ICONS[sound.id];
              return (
                <button
                  key={sound.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({
                      soundEnabled: sound.id === 'off' ? settings.soundEnabled : true,
                      ambientSound: sound.id,
                    });
                    if (sound.id === 'off' && settings.soundEnabled && settings.uiSoundsEnabled) {
                      playSoundEffect('tap');
                    }
                  }}
                  aria-pressed={active}
                  className="fovea-control fovea-focus-ring flex h-10 items-center justify-center gap-1.5 px-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--secondary-soft)' : 'var(--bg-canvas)',
                    color: active ? 'var(--secondary)' : 'var(--text-secondary)',
                    border: active
                      ? '1px solid var(--secondary)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  <ThemeIcon
                    icon={SoundIcon}
                    size={15}
                    tone={active ? 'secondary' : 'muted'}
                    duotone={active}
                  />
                  <span>{sound.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Completion Banner */}
      {completedBanner && (
        <div
          className="fovea-surface flex w-full flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center"
          style={{ borderColor: 'var(--primary)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--primary-soft)' }}
            >
              <ThemeIcon icon={IconCheck} size={20} tone="primary" />
            </div>
            <div>
              <p className="text-sm font-bold">{completedBanner.label}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Ready to save {completedBanner.elapsedMinutes} min of {selectedSubject} to History.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onLogFromTimer({
                date: getTodayLocal(),
                startTime: completedBanner.startTime,
                subject: selectedSubject,
                topic: topic.trim() || undefined,
                minutes: completedBanner.elapsedMinutes,
                fromFocusTimer: true,
              });
              setCompletedBanner(null);
            }}
            className="fovea-control fovea-focus-ring inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold whitespace-nowrap"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <ThemeIcon icon={IconPlus} size={16} tone="on-primary" />
            Log Session
          </button>
        </div>
      )}

      {/* Session Context & Strict Focus Controls */}
      {!strictOverlayActive ? (
        <div className="fovea-surface grid w-full grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          <div>
            <label
              htmlFor="timer-subject-select"
              className="mb-1.5 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Subject
            </label>
            <select
              id="timer-subject-select"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="fovea-input h-11 w-full px-3 text-sm"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="timer-topic-input"
              className="mb-1.5 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Topic (optional)
            </label>
            <input
              id="timer-topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Practice set 4"
              className="fovea-input h-11 w-full px-3 text-sm"
            />
          </div>

          <div className="flex flex-col justify-between">
            <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Strict Focus <span className="font-normal" style={{ color: 'var(--text-muted)' }}>(3-switch guard)</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={strictFocus}
              onClick={() => setStrictFocus((v) => !v)}
              className="fovea-control fovea-focus-ring flex h-11 w-full items-center justify-between gap-2 px-3 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: strictFocus ? 'var(--tertiary-soft)' : 'var(--bg-canvas)',
                color: strictFocus ? 'var(--tertiary)' : 'var(--text-secondary)',
                border: `1px solid ${strictFocus ? 'var(--tertiary)' : 'var(--border-subtle)'}`,
              }}
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <ThemeIcon
                  icon={strictFocus ? IconShieldLock : IconMaximize}
                  size={16}
                  tone={strictFocus ? 'tertiary' : 'muted'}
                />
                Strict Lock
              </span>
              <span className="font-mono-num text-xs font-bold whitespace-nowrap">
                {strictFocus ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={exitFullscreenSafe}
          className="fovea-control fovea-focus-ring inline-flex h-11 items-center gap-2 px-5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <ThemeIcon icon={IconMinimize} size={16} tone="muted" />
          Exit Distraction-Free View
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Focus Timer</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Split-flap study clock with drift-free timing and optional Strict Focus tab-switch guard
          </p>
        </div>
        <div
          className="hidden h-10 w-10 items-center justify-center rounded-xl sm:flex"
          style={{ backgroundColor: 'var(--primary-soft)' }}
        >
          <ThemeIcon icon={IconClockPlay} size={22} tone="primary" duotone />
        </div>
      </div>

      {strictOverlayActive ? (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto px-4 py-8 backdrop-blur-md"
          style={{ backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Strict Focus Mode"
        >
          {timerBody}
        </div>
      ) : (
        timerBody
      )}

      {/* 3 Tab Switches Aborted Modal */}
      {abortedModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="strict-abort-title"
        >
          <div className="fovea-elevated w-full max-w-md p-6">
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--danger-soft)' }}
              >
                <ThemeIcon icon={IconAlertTriangle} size={22} tone="danger" duotone />
              </div>
              <div>
                <h2 id="strict-abort-title" className="font-display text-lg font-bold">
                  Session Stopped — 3 Tab Switches Detected
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Strict Focus Mode halted your clock after 3 tab switches. You completed{' '}
                  <span className="font-mono-num font-semibold">{abortedModal.elapsedMinutes} min</span>{' '}
                  of verified focus time. Would you like to log it or discard?
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAbortedModal(null)}
                className="fovea-control h-11 px-4 text-sm font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  const data = abortedModal;
                  setAbortedModal(null);
                  onLogFromTimer({
                    date: getTodayLocal(),
                    startTime: data.startTime,
                    subject: selectedSubject,
                    topic: topic.trim() || undefined,
                    minutes: data.elapsedMinutes,
                    fromFocusTimer: true,
                  });
                }}
                className="fovea-control h-11 px-5 text-sm font-semibold"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              >
                Log {abortedModal.elapsedMinutes} min
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
