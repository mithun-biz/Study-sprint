import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconArrowBackUp, IconCheck, IconX } from '@tabler/icons-react';
import {
  AppState,
  ConfidenceLevel,
  ExamItem,
  NavView,
  SessionModalPrefill,
  StudySession,
  UserSettings,
} from './types/fovea';
import { computeSmartAlerts, getAllSubjects, getStudyStreak } from './utils/analytics';
import {
  ambientAudio,
  playChime,
  playSoundEffect,
  SoundEffectType,
  triggerBrowserNotification,
} from './utils/audio';
import { getLastHapticAt, triggerHaptic } from './utils/haptics';
import {
  INTRO_TOUR_STEPS,
  markIntroTourSeen,
  shouldAutoShowIntroTour,
} from './utils/introTour';
import { formatHoursValueAsHm, getCurrentTime24h, getTodayLocal } from './utils/dateUtils';
import {
  buildRiyaSampleState,
  createEmptyState,
  loadState,
  mergeAppStates,
  saveState,
} from './utils/storage';
import { AmbientCanvas } from './components/AmbientCanvas';
import { ClickEffectsLayer } from './components/ClickEffectsLayer';
import { DashboardView } from './components/DashboardView';
import { ExamsView } from './components/ExamsView';
import { FloatingStudyBot } from './components/FloatingStudyBot';
import { FocusTimerView } from './components/FocusTimerView';
import { HistoryView } from './components/HistoryView';
import { IntroTourRobot, IntroTourStage } from './components/IntroTourRobot';
import { LayoutShell } from './components/LayoutShell';
import { SessionModal } from './components/SessionModal';
import { SettingsView } from './components/SettingsView';
import { ThemeIcon } from './components/ThemeIcon';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [todayStr, setTodayStr] = useState<string>(() => getTodayLocal());
  const [state, setState] = useState<AppState>(() => {
    const loaded = loadState();
    const today = getTodayLocal();
    if (loaded.checkInDates.includes(today)) return loaded;
    return {
      ...loaded,
      checkInDates: [...loaded.checkInDates, today].sort(),
    };
  });
  const [activeView, setActiveView] = useState<NavView>('dashboard');

  // Session Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [modalPrefill, setModalPrefill] = useState<SessionModalPrefill | null>(null);

  // 5-second Undo Delete Toast
  const [deletedUndo, setDeletedUndo] = useState<StudySession | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // General Info Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // First-start guide robot (runs automatically once on first open per device if enabled)
  const [introStage, setIntroStage] = useState<IntroTourStage>(() =>
    shouldAutoShowIntroTour(state.settings.introBotEnabled) ? 'welcome' : 'closed'
  );
  const [introStepIndex, setIntroStepIndex] = useState(0);

  useEffect(() => {
    if (introStage === 'welcome') {
      markIntroTourSeen();
    }
  }, [introStage]);

  // Sync palette & light/dark mode onto document.documentElement
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', state.settings.palette);
    if (state.settings.colorMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.palette, state.settings.colorMode]);

  // Persist every state change resiliently to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Sync procedural offline ambient soundscape with user settings
  useEffect(() => {
    if (!state.settings.soundEnabled || state.settings.ambientSound === 'off') {
      ambientAudio.stop();
      return;
    }
    ambientAudio.start(state.settings.ambientSound, state.settings.ambientVolume);
  }, [state.settings.soundEnabled, state.settings.ambientSound, state.settings.ambientVolume]);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  const playUi = useCallback(
    (kind: SoundEffectType) => {
      if (state.settings.soundEnabled && state.settings.uiSoundsEnabled) {
        playSoundEffect(kind);
      }
      if (state.settings.hapticsEnabled) {
        const pattern =
          kind === 'success' || kind === 'complete'
            ? 'success'
            : kind === 'delete'
              ? 'delete'
              : kind === 'warning'
                ? 'warning'
                : kind === 'toggle'
                  ? 'toggle'
                  : 'tap';
        if (pattern !== 'tap' || Date.now() - getLastHapticAt() > 250) {
          triggerHaptic(pattern, true);
        }
      }
    },
    [state.settings.soundEnabled, state.settings.uiSoundsEnabled, state.settings.hapticsEnabled]
  );

  // Automatically light up today's streak flame when returning on a new local day
  useEffect(() => {
    const syncDailyCheckIn = () => {
      const currentDay = getTodayLocal();
      setTodayStr((prevDay) => (prevDay === currentDay ? prevDay : currentDay));
      setState((prev) => {
        if (prev.checkInDates.includes(currentDay)) return prev;
        return {
          ...prev,
          checkInDates: [...prev.checkInDates, currentDay].sort(),
        };
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncDailyCheckIn();
    };

    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(syncDailyCheckIn, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3600);
  }, []);

  // Optional daily reminder check while app is open
  useEffect(() => {
    if (!state.settings.notificationsEnabled) return;

    const checkReminder = () => {
      const today = getTodayLocal();
      if (state.settings.lastReminderDate === today) return;
      const nowTime = getCurrentTime24h();
      if (nowTime >= state.settings.dailyReminderTime) {
        const studiedToday = state.sessions.some((s) => s.date === today);
        if (!studiedToday) {
          const msg =
            state.settings.notificationTone === 'playful'
              ? 'Time for a quick study sprint — keep your Study Sprint streak warm!'
              : 'Daily study reminder: No session logged yet today.';
          triggerBrowserNotification('Study Sprint — Daily Study Reminder', msg);
          if (state.settings.soundEnabled) playChime('test');
        }
        setState((prev) => ({
          ...prev,
          settings: { ...prev.settings, lastReminderDate: today },
        }));
      }
    };

    checkReminder();
    const id = window.setInterval(checkReminder, 60_000);
    return () => window.clearInterval(id);
  }, [
    state.settings.notificationsEnabled,
    state.settings.dailyReminderTime,
    state.settings.lastReminderDate,
    state.settings.notificationTone,
    state.settings.soundEnabled,
    state.sessions,
  ]);

  const allSubjects = useMemo(
    () => getAllSubjects(state.sessions, state.settings.customSubjects),
    [state.sessions, state.settings.customSubjects]
  );

  const alerts = useMemo(
    () => computeSmartAlerts(state.sessions, state.exams, state.settings, todayStr),
    [state.sessions, state.exams, state.settings, todayStr]
  );

  const streak = useMemo(
    () => getStudyStreak(state.sessions, todayStr, state.checkInDates),
    [state.sessions, todayStr, state.checkInDates]
  );

  const handleOpenLogModal = useCallback((prefill?: SessionModalPrefill) => {
    setEditingSession(null);
    setModalPrefill(prefill ?? null);
    setModalOpen(true);
  }, []);

  const handleEditSession = useCallback((session: StudySession) => {
    setEditingSession(session);
    setModalPrefill(null);
    setModalOpen(true);
  }, []);

  const handleSaveSession = useCallback(
    (payload: {
      id?: string;
      date: string;
      startTime: string;
      subject: string;
      topic?: string;
      minutes: number;
      confidence: ConfidenceLevel;
    }) => {
      setState((prev) => {
        if (payload.id) {
          return {
            ...prev,
            sessions: prev.sessions.map((s) =>
              s.id === payload.id
                ? {
                    ...s,
                    date: payload.date,
                    startTime: payload.startTime,
                    subject: payload.subject,
                    topic: payload.topic,
                    minutes: payload.minutes,
                    confidence: payload.confidence,
                  }
                : s
            ),
          };
        }
        const newSession: StudySession = {
          id: generateId('sess'),
          date: payload.date,
          startTime: payload.startTime,
          subject: payload.subject,
          topic: payload.topic,
          minutes: payload.minutes,
          confidence: payload.confidence,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          sessions: [newSession, ...prev.sessions],
        };
      });

      setModalOpen(false);
      setEditingSession(null);
      setModalPrefill(null);
      playUi('success');
      showToast(
        payload.id
          ? `Updated ${payload.subject} session (${payload.minutes} min).`
          : `Logged ${payload.minutes} min of ${payload.subject}.`
      );
    },
    [showToast, playUi]
  );

  const handleDeleteSession = useCallback(
    (session: StudySession) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== session.id),
      }));

      playUi('delete');
      setDeletedUndo(session);
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => {
        setDeletedUndo(null);
      }, 5000);
    },
    [playUi]
  );

  const handleUndoDelete = useCallback(() => {
    if (!deletedUndo) return;
    const restored = deletedUndo;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setDeletedUndo(null);
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.some((s) => s.id === restored.id)
        ? prev.sessions
        : [restored, ...prev.sessions],
    }));
    playUi('success');
    showToast(`Restored ${restored.subject} session (${restored.minutes} min).`);
  }, [deletedUndo, showToast, playUi]);

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleAddCustomSubject = useCallback((subjectName: string) => {
    const clean = subjectName.trim();
    if (!clean) return;
    setState((prev) => {
      const exists = getAllSubjects(prev.sessions, prev.settings.customSubjects).some(
        (s) => s.toLowerCase() === clean.toLowerCase()
      );
      if (exists) return prev;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          customSubjects: [...prev.settings.customSubjects, clean],
        },
      };
    });
  }, []);

  const handleRemoveCustomSubject = useCallback((subjectName: string) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        customSubjects: prev.settings.customSubjects.filter((s) => s !== subjectName),
      },
    }));
  }, []);

  const handleSaveExam = useCallback(
    (payload: Omit<ExamItem, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (payload.id) {
          return {
            ...prev,
            exams: prev.exams.map((ex) =>
              ex.id === payload.id
                ? {
                    id: ex.id,
                    title: payload.title,
                    subject: payload.subject,
                    examDate: payload.examDate,
                    targetHours: payload.targetHours,
                  }
                : ex
            ),
          };
        }
        return {
          ...prev,
          exams: [
            ...prev.exams,
            {
              id: generateId('exam'),
              title: payload.title,
              subject: payload.subject,
              examDate: payload.examDate,
              targetHours: payload.targetHours,
            },
          ],
        };
      });
      playUi('success');
      showToast(payload.id ? `Updated exam "${payload.title}".` : `Added exam "${payload.title}".`);
    },
    [showToast, playUi]
  );

  const handleDeleteExam = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
      }));
      playUi('delete');
      showToast('Exam removed.');
    },
    [showToast, playUi]
  );

  const handleLoadSampleData = useCallback(() => {
    setState((prev) =>
      buildRiyaSampleState({
        palette: prev.settings.palette,
        colorMode: prev.settings.colorMode,
        ambientMotion: prev.settings.ambientMotion,
        showQuotes: prev.settings.showQuotes,
        notificationTone: prev.settings.notificationTone,
        soundEnabled: prev.settings.soundEnabled,
        uiSoundsEnabled: prev.settings.uiSoundsEnabled,
        hapticsEnabled: prev.settings.hapticsEnabled,
        ambientSound: prev.settings.ambientSound,
        ambientVolume: prev.settings.ambientVolume,
        introBotEnabled: prev.settings.introBotEnabled,
      })
    );
    playUi('success');
    showToast('Loaded Riya sample study data.');
  }, [showToast, playUi]);

  const handleImportState = useCallback(
    (incoming: AppState, mode: 'merge' | 'replace') => {
      setState((prev) => (mode === 'merge' ? mergeAppStates(prev, incoming) : incoming));
      showToast(
        mode === 'merge'
          ? `Merged backup (${incoming.sessions.length} sessions checked).`
          : `Replaced local data with backup (${incoming.sessions.length} sessions).`
      );
    },
    [showToast]
  );

  const handleClearAllData = useCallback(() => {
    setState((prev) => {
      const empty = createEmptyState();
      return {
        ...empty,
        settings: {
          ...empty.settings,
          palette: prev.settings.palette,
          colorMode: prev.settings.colorMode,
          ambientMotion: prev.settings.ambientMotion,
          introBotEnabled: prev.settings.introBotEnabled,
        },
      };
    });
    setDeletedUndo(null);
    showToast('Cleared all local study records.');
  }, [showToast]);

  const handleStartIntroTour = useCallback((loadDemo: boolean) => {
    markIntroTourSeen();
    if (loadDemo) {
      setState((prev) =>
        buildRiyaSampleState({
          palette: prev.settings.palette,
          colorMode: prev.settings.colorMode,
          ambientMotion: prev.settings.ambientMotion,
          showQuotes: prev.settings.showQuotes,
          notificationTone: prev.settings.notificationTone,
          soundEnabled: prev.settings.soundEnabled,
          uiSoundsEnabled: prev.settings.uiSoundsEnabled,
          hapticsEnabled: prev.settings.hapticsEnabled,
          ambientSound: prev.settings.ambientSound,
          ambientVolume: prev.settings.ambientVolume,
          introBotEnabled: prev.settings.introBotEnabled,
        })
      );
    }
    setIntroStepIndex(0);
    setActiveView(INTRO_TOUR_STEPS[0].view);
    setIntroStage('touring');
  }, []);

  const handleIntroStepChange = useCallback((nextIndex: number) => {
    const bounded = Math.max(0, Math.min(INTRO_TOUR_STEPS.length - 1, nextIndex));
    setIntroStepIndex(bounded);
    setActiveView(INTRO_TOUR_STEPS[bounded].view);
  }, []);

  const handleCloseIntroTour = useCallback(() => {
    markIntroTourSeen();
    setIntroStage('closed');
  }, []);

  const handleToggleIntroTourFromSettings = useCallback(() => {
    playUi('toggle');
    if (introStage !== 'closed') {
      setIntroStage('closed');
      return;
    }
    setIntroStepIndex(0);
    setActiveView(INTRO_TOUR_STEPS[0].view);
    setIntroStage('touring');
  }, [introStage, playUi]);

  const tourHighlightBot =
    introStage === 'touring' && Boolean(INTRO_TOUR_STEPS[introStepIndex]?.highlightFloatingBot);

  return (
    <>
      <AmbientCanvas
        palette={state.settings.palette}
        colorMode={state.settings.colorMode}
        motionLevel={state.settings.ambientMotion}
      />

      <ClickEffectsLayer
        soundEnabled={state.settings.soundEnabled}
        uiSoundsEnabled={state.settings.uiSoundsEnabled}
        hapticsEnabled={state.settings.hapticsEnabled}
      />

      <LayoutShell
        activeView={activeView}
        onSelectView={(view) => {
          if (view !== activeView) playUi('tap');
          setActiveView(view);
        }}
        palette={state.settings.palette}
        colorMode={state.settings.colorMode}
        onSelectPalette={(palette) => {
          playUi('toggle');
          handleUpdateSettings({ palette });
        }}
        onToggleColorMode={() => {
          playUi('toggle');
          handleUpdateSettings({
            colorMode: state.settings.colorMode === 'dark' ? 'light' : 'dark',
          });
        }}
        soundEnabled={state.settings.soundEnabled}
        uiSoundsEnabled={state.settings.uiSoundsEnabled}
        hapticsEnabled={state.settings.hapticsEnabled}
        ambientSound={state.settings.ambientSound}
        ambientVolume={state.settings.ambientVolume}
        onUpdateSettings={handleUpdateSettings}
        alerts={alerts}
        streak={streak}
        onOpenLogModal={handleOpenLogModal}
      >
        {activeView === 'dashboard' && (
          <DashboardView
            sessions={state.sessions}
            exams={state.exams}
            checkInDates={state.checkInDates}
            settings={state.settings}
            alerts={alerts}
            onOpenLogModal={handleOpenLogModal}
            onUpdateWeeklyGoal={(hours) => {
              playUi('success');
              handleUpdateSettings({ weeklyGoalHours: hours });
              showToast(`Weekly goal updated to ${formatHoursValueAsHm(hours)}.`);
            }}
            onLoadSampleData={handleLoadSampleData}
            onNavigateFocus={() => {
              playUi('tap');
              setActiveView('timer');
            }}
          />
        )}

        {activeView === 'history' && (
          <HistoryView
            sessions={state.sessions}
            subjects={allSubjects}
            onEditSession={handleEditSession}
            onDeleteSession={handleDeleteSession}
            onOpenLogModal={() => handleOpenLogModal()}
          />
        )}

        {activeView === 'timer' && (
          <FocusTimerView
            subjects={allSubjects}
            settings={state.settings}
            onUpdateSettings={handleUpdateSettings}
            onLogFromTimer={(prefill) => handleOpenLogModal(prefill)}
          />
        )}

        {activeView === 'exams' && (
          <ExamsView
            exams={state.exams}
            sessions={state.sessions}
            subjects={allSubjects}
            onSaveExam={handleSaveExam}
            onDeleteExam={handleDeleteExam}
            onOpenLogModal={handleOpenLogModal}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            state={state}
            onUpdateSettings={handleUpdateSettings}
            onAddCustomSubject={handleAddCustomSubject}
            onRemoveCustomSubject={handleRemoveCustomSubject}
            onImportState={handleImportState}
            onLoadDemoData={handleLoadSampleData}
            onClearAllData={handleClearAllData}
            introTourOpen={introStage !== 'closed'}
            onToggleIntroTour={handleToggleIntroTourFromSettings}
            onNotifyToast={showToast}
          />
        )}
      </LayoutShell>

      {/* Persistent Floating StudyBot Assistant */}
      <FloatingStudyBot
        sessions={state.sessions}
        exams={state.exams}
        checkInDates={state.checkInDates}
        settings={state.settings}
        tourHighlight={tourHighlightBot}
        onOpenLogModal={handleOpenLogModal}
        onNavigateFocus={() => {
          playUi('tap');
          setActiveView('timer');
        }}
      />

      {/* First-Start Interactive Introduction Robot */}
      <IntroTourRobot
        stage={introStage}
        stepIndex={introStepIndex}
        hasExistingSessions={state.sessions.length > 0}
        soundEnabled={state.settings.soundEnabled}
        uiSoundsEnabled={state.settings.uiSoundsEnabled}
        hapticsEnabled={state.settings.hapticsEnabled}
        onStartTour={handleStartIntroTour}
        onStepChange={handleIntroStepChange}
        onCloseTour={handleCloseIntroTour}
      />

      {/* F1 Add / F3 Edit Session Modal */}
      <SessionModal
        isOpen={modalOpen}
        editingSession={editingSession}
        prefill={modalPrefill}
        subjects={allSubjects}
        hapticsEnabled={state.settings.hapticsEnabled}
        onAddCustomSubject={handleAddCustomSubject}
        onSave={handleSaveSession}
        onClose={() => {
          setModalOpen(false);
          setEditingSession(null);
          setModalPrefill(null);
        }}
      />

      {/* 5-Second Undo Delete Toast */}
      {deletedUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fovea-elevated fovea-toast-enter fixed right-4 bottom-[138px] z-50 flex items-center gap-3 px-4 py-3 lg:right-6 lg:bottom-24"
          style={{ border: '1px solid var(--border-strong)' }}
        >
          <span className="text-xs font-medium">
            Deleted <strong>{deletedUndo.subject}</strong> ({deletedUndo.minutes} min)
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="fovea-control inline-flex h-8 items-center gap-1 px-3 text-xs font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <ThemeIcon icon={IconArrowBackUp} size={14} tone="on-primary" />
            Undo
          </button>
          <button
            type="button"
            onClick={() => setDeletedUndo(null)}
            aria-label="Dismiss undo notification"
            className="p-1 opacity-70 hover:opacity-100"
          >
            <ThemeIcon icon={IconX} size={15} tone="muted" />
          </button>
        </div>
      )}

      {/* General Toast */}
      {toastMsg && !deletedUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fovea-elevated fovea-toast-enter fixed right-4 bottom-[138px] z-50 flex max-w-sm items-center gap-2.5 px-4 py-3 lg:right-6 lg:bottom-24"
          style={{ border: '1px solid var(--border-strong)' }}
        >
          <ThemeIcon icon={IconCheck} size={16} tone="secondary" />
          <span className="text-xs font-medium">{toastMsg}</span>
        </div>
      )}
    </>
  );
}
