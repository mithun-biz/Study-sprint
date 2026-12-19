import React, { useEffect, useState } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconRobot,
  IconSparkles,
  IconX,
} from '@tabler/icons-react';
import { playSoundEffect } from '../utils/audio';
import { triggerHaptic } from '../utils/haptics';
import { INTRO_TOUR_STEPS } from '../utils/introTour';
import { ThemeIcon } from './ThemeIcon';

export type IntroTourStage = 'closed' | 'welcome' | 'touring';

interface IntroTourRobotProps {
  stage: IntroTourStage;
  stepIndex: number;
  hasExistingSessions: boolean;
  soundEnabled: boolean;
  uiSoundsEnabled: boolean;
  hapticsEnabled: boolean;
  onStartTour: (loadDemoData: boolean) => void;
  onStepChange: (nextIndex: number) => void;
  onCloseTour: () => void;
}

function RobotMascotBadge({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const isLg = size === 'lg';
  return (
    <div
      className={`fovea-robot-bob relative flex shrink-0 items-center justify-center rounded-2xl ${
        isLg ? 'h-14 w-14' : 'h-11 w-11'
      }`}
      style={{
        backgroundColor: 'var(--primary)',
        color: 'var(--on-primary)',
        boxShadow:
          '0 10px 24px -8px color-mix(in srgb, var(--primary) 55%, rgba(15, 23, 42, 0.35))',
      }}
    >
      <ThemeIcon icon={IconRobot} size={isLg ? 30 : 23} tone="on-primary" />
      <span
        aria-hidden="true"
        className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full"
        style={{
          backgroundColor: 'var(--secondary)',
          border: '2px solid var(--bg-elevated)',
        }}
      />
    </div>
  );
}

export function IntroTourRobot({
  stage,
  stepIndex,
  hasExistingSessions,
  soundEnabled,
  uiSoundsEnabled,
  hapticsEnabled,
  onStartTour,
  onStepChange,
  onCloseTour,
}: IntroTourRobotProps) {
  const [loadSampleForTour, setLoadSampleForTour] = useState(true);

  const playStepFeedback = (kind: 'tap' | 'toggle' | 'success') => {
    if (soundEnabled && uiSoundsEnabled) {
      playSoundEffect(kind);
    }
    if (hapticsEnabled) {
      triggerHaptic(kind === 'success' ? 'success' : kind === 'toggle' ? 'toggle' : 'tick', true);
    }
  };

  useEffect(() => {
    if (stage === 'closed') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseTour();
        return;
      }

      if (stage === 'touring') {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (stepIndex < INTRO_TOUR_STEPS.length - 1) {
            onStepChange(stepIndex + 1);
          } else {
            onCloseTour();
          }
        } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
          e.preventDefault();
          onStepChange(stepIndex - 1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, stepIndex, onStepChange, onCloseTour]);

  if (stage === 'closed') return null;

  if (stage === 'welcome') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="intro-robot-welcome-title"
      >
        <div
          className="fovea-elevated fovea-modal-enter relative w-full max-w-md p-6"
          style={{
            border: '1px solid var(--border-strong)',
            boxShadow: '0 24px 54px -16px rgba(15, 23, 42, 0.35), var(--card-shadow)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              playStepFeedback('tap');
              onCloseTour();
            }}
            aria-label="Skip welcome tour"
            className="fovea-control fovea-focus-ring absolute top-4 right-4 flex h-9 w-9 items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ThemeIcon icon={IconX} size={17} tone="muted" />
          </button>

          <div className="flex items-start gap-4 pr-8">
            <RobotMascotBadge size="lg" />
            <div className="min-w-0">
              <span
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--secondary-soft)',
                  color: 'var(--secondary)',
                }}
              >
                <ThemeIcon icon={IconSparkles} size={12} tone="secondary" />
                First-Time Guide Bot
              </span>
              <h2
                id="intro-robot-welcome-title"
                className="font-display mt-1.5 text-xl font-bold tracking-tight"
              >
                Hi! Want a quick tour of Study Sprint?
              </h2>
            </div>
          </div>

          <p className="mt-3.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            I&apos;m <strong>Studo</strong>, your offline introduction robot. I can walk you through
            the study dashboard, quick session logger, filterable history, Pomodoro flip timer, exam
            pacing, and the floating StudyBot in under a minute.
          </p>

          {!hasExistingSessions && (
            <label
              className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <input
                type="checkbox"
                checked={loadSampleForTour}
                onChange={(e) => setLoadSampleForTour(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              <span>Load sample study data (Riya) so charts &amp; alerts come alive</span>
            </label>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => {
                playStepFeedback('tap');
                onCloseTour();
              }}
              className="fovea-control fovea-focus-ring inline-flex h-11 items-center justify-center px-4 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              Skip Tour
            </button>
            <button
              type="button"
              onClick={() => {
                playStepFeedback('toggle');
                onStartTour(!hasExistingSessions && loadSampleForTour);
              }}
              className="fovea-control fovea-focus-ring group inline-flex h-11 items-center justify-center gap-2 px-5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary)',
              }}
            >
              <span>Show Me Around</span>
              <span className="inline-flex transition-transform duration-150 group-hover:translate-x-0.5">
                <ThemeIcon icon={IconArrowRight} size={15} tone="on-primary" />
              </span>
            </button>
          </div>

          <p className="mt-3 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Runs only once on first start on this device — toggle anytime in Settings.
          </p>
        </div>
      </div>
    );
  }

  // stage === 'touring'
  const totalSteps = INTRO_TOUR_STEPS.length;
  const safeIndex = Math.max(0, Math.min(totalSteps - 1, stepIndex));
  const step = INTRO_TOUR_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSteps - 1;
  const progressPct = Math.round(((safeIndex + 1) / totalSteps) * 100);

  return (
    <aside
      data-testid="intro-tour-robot-card"
      role="dialog"
      aria-label={`Studo guided tour step ${safeIndex + 1} of ${totalSteps}: ${step.title}`}
      className="fovea-elevated fovea-bot-panel-enter fixed right-3 bottom-[136px] left-3 z-50 overflow-hidden lg:right-auto lg:bottom-6 lg:left-[calc(50%+120px)] lg:w-[490px] lg:-translate-x-1/2"
      style={{
        border: '1.5px solid var(--border-strong)',
        boxShadow: '0 22px 50px -14px rgba(15, 23, 42, 0.34), var(--card-shadow)',
      }}
    >
      {/* Top Progress Bar */}
      <div className="h-1 w-full" style={{ backgroundColor: 'var(--bg-canvas)' }}>
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${progressPct}%`,
            backgroundColor: 'var(--primary)',
          }}
        />
      </div>

      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          <RobotMascotBadge size="md" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                  }}
                >
                  {safeIndex + 1}/{totalSteps}
                </span>
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--secondary)' }}
                >
                  Studo · {step.badge}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  playStepFeedback('tap');
                  onCloseTour();
                }}
                aria-label="Close guide robot tour"
                className="fovea-control fovea-focus-ring flex h-8 w-8 shrink-0 items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ThemeIcon icon={IconX} size={15} tone="muted" />
              </button>
            </div>

            <h3 className="font-display mt-1 text-base font-bold tracking-tight">
              {step.title}
            </h3>
            <p
              className="mt-1.5 text-xs leading-relaxed sm:text-[13px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {step.description}
            </p>
            <p
              className="mt-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-muted)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {step.tip}
            </p>
          </div>
        </div>

        {/* Step Controls */}
        <div
          className="mt-4 flex items-center justify-between gap-2 pt-3"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => {
              playStepFeedback('tap');
              onCloseTour();
            }}
            className="fovea-control fovea-focus-ring px-2.5 py-1.5 text-xs font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => {
                  playStepFeedback('tap');
                  onStepChange(safeIndex - 1);
                }}
                className="fovea-control fovea-focus-ring inline-flex h-9 items-center gap-1 px-3 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ThemeIcon icon={IconArrowLeft} size={14} tone="muted" />
                Back
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  playStepFeedback('success');
                  onCloseTour();
                } else {
                  playStepFeedback('tap');
                  onStepChange(safeIndex + 1);
                }
              }}
              className="fovea-control fovea-focus-ring group inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold"
              style={{
                backgroundColor: isLast ? 'var(--secondary)' : 'var(--primary)',
                color: isLast ? 'var(--on-secondary)' : 'var(--on-primary)',
              }}
            >
              {isLast ? (
                <>
                  <IconCheck size={14} stroke={2} aria-hidden="true" />
                  Finish Tour
                </>
              ) : (
                <>
                  <span>Next</span>
                  <span className="inline-flex transition-transform duration-150 group-hover:translate-x-0.5">
                    <ThemeIcon icon={IconArrowRight} size={14} tone="on-primary" />
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
