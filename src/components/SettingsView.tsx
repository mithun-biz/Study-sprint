import React, { useRef, useState } from 'react';
import {
  IconBell,
  IconCheck,
  IconCloudRain,
  IconDatabaseExport,
  IconDatabaseImport,
  IconDeviceMobileVibration,
  IconFileSpreadsheet,
  IconFlame,
  IconHeadphones,
  IconMoon,
  IconMusic,
  IconPalette,
  IconPlus,
  IconRipple,
  IconRobot,
  IconSparkles,
  IconSun,
  IconTrash,
  IconUser,
  IconVolume,
  IconVolumeOff,
  IconWaveSine,
  IconX,
} from '@tabler/icons-react';
import type { IconProps } from '@tabler/icons-react';
import {
  AmbientMotionLevel,
  AmbientSoundId,
  AppState,
  DEFAULT_SUBJECTS,
  NotificationTone,
  PALETTE_METAS,
  PaletteId,
  UserSettings,
} from '../types/fovea';
import {
  AMBIENT_SOUNDS,
  getBrowserNotificationStatus,
  playChime,
  playSoundEffect,
  requestBrowserNotificationPermission,
  triggerBrowserNotification,
} from '../utils/audio';
import { getTodayLocal } from '../utils/dateUtils';
import { isHapticsSupported, triggerHaptic } from '../utils/haptics';
import { serializeSessionsToCsv, validateAppStatePayload } from '../utils/storage';
import { ThemeIcon } from './ThemeIcon';

const SETTINGS_SOUND_ICONS: Record<AmbientSoundId, React.ComponentType<IconProps>> = {
  off: IconVolumeOff,
  rain: IconCloudRain,
  brown: IconWaveSine,
  fireplace: IconFlame,
  waves: IconRipple,
  drone: IconMusic,
};

interface SettingsViewProps {
  state: AppState;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onAddCustomSubject: (subject: string) => void;
  onRemoveCustomSubject: (subject: string) => void;
  onImportState: (incoming: AppState, mode: 'merge' | 'replace') => void;
  onLoadDemoData: () => void;
  onClearAllData: () => void;
  introTourOpen?: boolean;
  onToggleIntroTour?: () => void;
  onNotifyToast: (message: string) => void;
}

export function SettingsView({
  state,
  onUpdateSettings,
  onAddCustomSubject,
  onRemoveCustomSubject,
  onImportState,
  onLoadDemoData,
  onClearAllData,
  introTourOpen = false,
  onToggleIntroTour,
  onNotifyToast,
}: SettingsViewProps) {
  const { settings } = state;

  const [weeklyGoalDraft, setWeeklyGoalDraft] = useState(String(settings.weeklyGoalHours));
  const [neglectDraft, setNeglectDraft] = useState(String(settings.neglectThresholdDays));
  const [pomoFocusDraft, setPomoFocusDraft] = useState(String(settings.pomodoroFocusMinutes));
  const [pomoBreakDraft, setPomoBreakDraft] = useState(String(settings.pomodoroBreakMinutes));
  const [goalsError, setGoalsError] = useState<string | null>(null);

  const [newSubject, setNewSubject] = useState('');
  const [notifStatus, setNotifStatus] = useState(() => getBrowserNotificationStatus());
  const [pendingImport, setPendingImport] = useState<AppState | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    const g = Number(weeklyGoalDraft);
    const n = Number(neglectDraft);
    const pf = Number(pomoFocusDraft);
    const pb = Number(pomoBreakDraft);

    if (!Number.isFinite(g) || g < 0.5 || g > 168) {
      setGoalsError('Weekly goal must be between 0.5 and 168 hours.');
      return;
    }
    if (!Number.isInteger(n) || n < 1 || n > 30) {
      setGoalsError('Neglected-subject threshold must be a whole number from 1 to 30 days.');
      return;
    }
    if (!Number.isInteger(pf) || pf < 5 || pf > 180) {
      setGoalsError('Pomodoro focus length must be 5–180 minutes.');
      return;
    }
    if (!Number.isInteger(pb) || pb < 1 || pb > 60) {
      setGoalsError('Pomodoro break length must be 1–60 minutes.');
      return;
    }

    setGoalsError(null);
    onUpdateSettings({
      weeklyGoalHours: Number(g.toFixed(2)),
      neglectThresholdDays: n,
      pomodoroFocusMinutes: pf,
      pomodoroBreakMinutes: pb,
    });
    onNotifyToast('Study goals and timer defaults updated.');
  };

  const handleToggleBrowserNotifications = async () => {
    if (settings.notificationsEnabled) {
      onUpdateSettings({ notificationsEnabled: false });
      return;
    }
    const status = await requestBrowserNotificationPermission();
    setNotifStatus(status);
    if (status === 'granted') {
      onUpdateSettings({ notificationsEnabled: true });
      onNotifyToast('Browser notifications enabled.');
    } else if (status === 'unsupported') {
      onNotifyToast('Web Notifications are not supported in this browser; in-app alerts remain active.');
    } else {
      onNotifyToast('Notification permission was not granted; in-app Smart Alerts remain active.');
    }
  };

  const handleSendTestNotification = () => {
    if (settings.soundEnabled) playChime('test');
    const title = 'Study Sprint';
    const body =
      settings.notificationTone === 'playful'
        ? 'Focus check! A quick 25-minute block keeps your momentum bright.'
        : 'Study reminder test: Your daily reminder alerts are active.';

    const sentBrowser = settings.notificationsEnabled && triggerBrowserNotification(title, body);
    onNotifyToast(
      sentBrowser
        ? 'Test browser notification and chime sent!'
        : `In-app test alert: ${body}`
    );
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const today = getTodayLocal();
    triggerDownload(JSON.stringify(state, null, 2), `study-sprint-backup-${today}.json`, 'application/json');
    onNotifyToast('Exported lossless JSON backup.');
  };

  const handleExportCsv = () => {
    const today = getTodayLocal();
    const csv = serializeSessionsToCsv(state.sessions);
    triggerDownload(csv, `study-sprint-sessions-${today}.csv`, 'text/csv;charset=utf-8');
    onNotifyToast(`Exported ${state.sessions.length} sessions as CSV.`);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result ?? ''));
        const validated = validateAppStatePayload(parsed);
        if (validated.error || !validated.state) {
          onNotifyToast(`Import failed: ${validated.error ?? 'Invalid schema.'}`);
          return;
        }
        setPendingImport(validated.state);
      } catch {
        onNotifyToast('Import failed: File is not valid JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="font-mono-num text-xs font-semibold" style={{ color: 'var(--primary)' }}>
          STUDY SPRINT
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold tracking-tight">
          Settings &amp; Environments
        </h1>
        <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Customize your study world, goals, subjects, browser-native notifications, and offline backups
        </p>
      </div>

      {/* 1. Profile */}
      <section className="fovea-surface space-y-4 p-5">
        <div className="flex items-center gap-2">
          <ThemeIcon icon={IconUser} size={19} tone="primary" duotone />
          <h2 className="font-display text-base font-bold">Profile</h2>
        </div>
        <div className="max-w-sm">
          <label
            htmlFor="settings-display-name"
            className="mb-1.5 block text-xs font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Display Name (optional, used in Dashboard greeting)
          </label>
          <input
            id="settings-display-name"
            type="text"
            maxLength={40}
            value={settings.displayName}
            onChange={(e) => onUpdateSettings({ displayName: e.target.value })}
            placeholder="e.g., Riya"
            className="fovea-input h-11 w-full px-3 text-sm"
          />
        </div>
      </section>

      {/* Guide Robot & Intro Tour Controls */}
      <section className="fovea-surface flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--primary-soft)' }}
          >
            <ThemeIcon icon={IconRobot} size={20} tone="primary" duotone />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">Introduction Robot (Studo)</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Auto-runs once on first start per device. Toggle the walkthrough on anytime or disable first-visit auto-start.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={settings.introBotEnabled}
            onClick={() => {
              const next = !settings.introBotEnabled;
              onUpdateSettings({ introBotEnabled: next });
              if (settings.soundEnabled && settings.uiSoundsEnabled) {
                playSoundEffect('toggle');
              }
              if (settings.hapticsEnabled) {
                triggerHaptic('toggle', true);
              }
            }}
            className="fovea-control fovea-focus-ring inline-flex h-11 items-center gap-2 px-3.5 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: settings.introBotEnabled ? 'var(--secondary-soft)' : 'var(--bg-canvas)',
              color: settings.introBotEnabled ? 'var(--secondary)' : 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            First-Visit Intro: {settings.introBotEnabled ? 'On' : 'Off'}
          </button>

          {onToggleIntroTour && (
            <button
              type="button"
              role="switch"
              aria-checked={introTourOpen}
              onClick={onToggleIntroTour}
              className="fovea-control fovea-focus-ring inline-flex h-11 items-center justify-center gap-2 px-4 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: introTourOpen ? 'var(--tertiary)' : 'var(--primary)',
                color: introTourOpen ? 'var(--on-tertiary)' : 'var(--on-primary)',
              }}
            >
              <ThemeIcon icon={IconRobot} size={17} tone="on-primary" />
              {introTourOpen ? 'Stop Guide Tour' : 'Start Guide Tour'}
            </button>
          )}
        </div>
      </section>

      {/* 2. Appearance & Immersive Environments */}
      <section className="fovea-surface space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ThemeIcon icon={IconPalette} size={19} tone="secondary" duotone />
            <div>
              <h2 className="font-display text-base font-bold">Appearance &amp; Environments</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Each world transforms Primary, Secondary, Tertiary tokens, card geometry, icons, and ambient particles
              </p>
            </div>
          </div>

          {/* Light / Dark Mode Switch */}
          <div
            className="flex items-center gap-1 p-1"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderRadius: 'var(--radius-control)',
              border: '1px solid var(--border-subtle)',
            }}
            role="group"
            aria-label="Color mode"
          >
            <button
              type="button"
              onClick={() => onUpdateSettings({ colorMode: 'light' })}
              className="fovea-control inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold"
              style={{
                backgroundColor: settings.colorMode === 'light' ? 'var(--primary)' : 'transparent',
                color: settings.colorMode === 'light' ? 'var(--on-primary)' : 'var(--text-secondary)',
              }}
            >
              <ThemeIcon
                icon={IconSun}
                size={15}
                tone={settings.colorMode === 'light' ? 'on-primary' : 'muted'}
              />
              Light
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ colorMode: 'dark' })}
              className="fovea-control inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold"
              style={{
                backgroundColor: settings.colorMode === 'dark' ? 'var(--primary)' : 'transparent',
                color: settings.colorMode === 'dark' ? 'var(--on-primary)' : 'var(--text-secondary)',
              }}
            >
              <ThemeIcon
                icon={IconMoon}
                size={15}
                tone={settings.colorMode === 'dark' ? 'on-primary' : 'muted'}
              />
              Dark
            </button>
          </div>
        </div>

        {/* 4 Environment Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PALETTE_METAS.map((meta) => {
            const active = settings.palette === meta.id;
            const swatches =
              settings.colorMode === 'dark' ? meta.darkSwatches : meta.lightSwatches;
            const canvasPreview =
              settings.colorMode === 'dark' ? meta.darkCanvas : meta.lightCanvas;

            return (
              <button
                key={meta.id}
                type="button"
                onClick={() => onUpdateSettings({ palette: meta.id as PaletteId })}
                aria-pressed={active}
                className="fovea-control fovea-focus-ring flex flex-col justify-between gap-3 p-4 text-left"
                style={{
                  backgroundColor: active ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                  border: active
                    ? '1.5px solid var(--primary)'
                    : '1px solid var(--border-subtle)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold">{meta.name}</p>
                    <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                      {meta.subtitle}
                    </p>
                  </div>
                  {/* 3-Swatch Triad Preview */}
                  <div
                    className="flex items-center gap-1 rounded-lg p-1.5"
                    style={{ backgroundColor: canvasPreview, border: '1px solid var(--border-subtle)' }}
                    aria-hidden="true"
                  >
                    {swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-4 w-4 rounded-full"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {meta.vibe}
                </p>
              </button>
            );
          })}
        </div>

        {/* Ambient Motion & Quotes */}
        <div
          className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div>
            <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <ThemeIcon icon={IconSparkles} size={15} tone="tertiary" />
              Background Motion &amp; Particles
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['off', 'subtle', 'vivid'] as AmbientMotionLevel[]).map((lvl) => {
                const active = settings.ambientMotion === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onUpdateSettings({ ambientMotion: lvl })}
                    className="fovea-control h-10 text-xs font-semibold capitalize"
                    style={{
                      backgroundColor: active ? 'var(--primary)' : 'var(--bg-canvas)',
                      color: active ? 'var(--on-primary)' : 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 sm:pt-5">
            <div>
              <p className="text-xs font-semibold">Daily Motivational Quotes</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Show subtle quote bar on Dashboard
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showQuotes}
              onClick={() => onUpdateSettings({ showQuotes: !settings.showQuotes })}
              className="fovea-control h-10 px-4 text-xs font-semibold whitespace-nowrap shrink-0"
              style={{
                backgroundColor: settings.showQuotes ? 'var(--secondary)' : 'var(--bg-canvas)',
                color: settings.showQuotes ? 'var(--on-secondary)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {settings.showQuotes ? 'Shown' : 'Hidden'}
            </button>
          </div>
        </div>
      </section>

      {/* 3. Study Goals & Timer Defaults */}
      <form onSubmit={handleSaveGoals} className="fovea-surface space-y-4 p-5">
        <h2 className="font-display text-base font-bold">Study Goals &amp; Timer Defaults</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="settings-weekly-goal" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Weekly Goal (0.5–168 hrs)
            </label>
            <input
              id="settings-weekly-goal"
              type="text"
              inputMode="decimal"
              value={weeklyGoalDraft}
              onChange={(e) => setWeeklyGoalDraft(e.target.value)}
              className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="settings-neglect-days" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Neglect Alert (1–30 days)
            </label>
            <input
              id="settings-neglect-days"
              type="text"
              inputMode="numeric"
              value={neglectDraft}
              onChange={(e) => setNeglectDraft(e.target.value)}
              className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="settings-pomo-focus" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Pomodoro Focus (min)
            </label>
            <input
              id="settings-pomo-focus"
              type="text"
              inputMode="numeric"
              value={pomoFocusDraft}
              onChange={(e) => setPomoFocusDraft(e.target.value)}
              className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="settings-pomo-break" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Pomodoro Break (min)
            </label>
            <input
              id="settings-pomo-break"
              type="text"
              inputMode="numeric"
              value={pomoBreakDraft}
              onChange={(e) => setPomoBreakDraft(e.target.value)}
              className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium">
            <input
              type="checkbox"
              checked={settings.strictFocusDefault}
              onChange={(e) => onUpdateSettings({ strictFocusDefault: e.target.checked })}
              className="h-4 w-4 accent-current"
              style={{ color: 'var(--primary)' }}
            />
            Enable Strict Focus Mode by default when opening Focus Timer
          </label>

          <button
            type="submit"
            className="fovea-control inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <ThemeIcon icon={IconCheck} size={16} tone="on-primary" />
            Save Defaults
          </button>
        </div>

        {goalsError && (
          <p role="alert" className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
            {goalsError}
          </p>
        )}
      </form>

      {/* 4. Subjects */}
      <section className="fovea-surface space-y-4 p-5">
        <h2 className="font-display text-base font-bold">Subjects</h2>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Default subjects: {DEFAULT_SUBJECTS.join(' · ')}
        </p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Add a custom subject"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (newSubject.trim()) {
                  onAddCustomSubject(newSubject.trim());
                  setNewSubject('');
                }
              }
            }}
            placeholder="Add custom subject (e.g., Economics, Physics)..."
            className="fovea-input h-11 flex-1 px-3 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (newSubject.trim()) {
                onAddCustomSubject(newSubject.trim());
                setNewSubject('');
              }
            }}
            className="fovea-control inline-flex h-11 items-center gap-1.5 px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--secondary)', color: 'var(--on-secondary)' }}
          >
            <ThemeIcon icon={IconPlus} size={16} tone="on-primary" />
            Add Subject
          </button>
        </div>

        {settings.customSubjects.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {settings.customSubjects.map((sub) => (
              <div
                key={sub}
                className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span>{sub}</span>
                <button
                  type="button"
                  onClick={() => onRemoveCustomSubject(sub)}
                  aria-label={`Remove custom subject ${sub}`}
                  className="hover:opacity-75"
                >
                  <ThemeIcon icon={IconX} size={14} tone="muted" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Smart Notifications (3-Layer Browser-Native) */}
      <section className="fovea-surface space-y-4 p-5">
        <div className="flex items-center gap-2">
          <ThemeIcon icon={IconBell} size={19} tone="tertiary" duotone />
          <div>
            <h2 className="font-display text-base font-bold">Smart Notifications</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Layer 1 In-App Smart Alerts &amp; Bell are always on · Layer 2 Web Notifications &amp; Layer 3 Web Audio Chimes below
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Alert Tone
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'playful', label: 'Playful' },
                  { id: 'direct', label: 'Direct & Minimal' },
                ] as Array<{ id: NotificationTone; label: string }>
              ).map((t) => {
                const active = settings.notificationTone === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ notificationTone: t.id })}
                    className="fovea-control h-10 text-xs font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--primary)' : 'var(--bg-canvas)',
                      color: active ? 'var(--on-primary)' : 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="settings-reminder-time" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Daily Reminder Time
            </label>
            <input
              id="settings-reminder-time"
              type="time"
              value={settings.dailyReminderTime}
              onChange={(e) => onUpdateSettings({ dailyReminderTime: e.target.value })}
              className="fovea-input font-mono-num h-10 w-full px-3 text-sm"
            />
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-3"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleToggleBrowserNotifications}
              className="fovea-control h-10 px-4 text-xs font-semibold"
              style={{
                backgroundColor: settings.notificationsEnabled ? 'var(--secondary)' : 'var(--bg-canvas)',
                color: settings.notificationsEnabled ? 'var(--on-secondary)' : 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              Browser Notifications: {settings.notificationsEnabled ? 'On' : 'Off'} ({notifStatus})
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !settings.soundEnabled;
                onUpdateSettings({ soundEnabled: next });
                if (next) playSoundEffect('toggle');
              }}
              className="fovea-control inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold"
              style={{
                backgroundColor: settings.soundEnabled ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                color: settings.soundEnabled ? 'var(--primary)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <ThemeIcon
                icon={settings.soundEnabled ? IconVolume : IconVolumeOff}
                size={16}
                tone={settings.soundEnabled ? 'primary' : 'muted'}
              />
              Master Sound: {settings.soundEnabled ? 'On' : 'Muted'}
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.uiSoundsEnabled}
              onClick={() => {
                const next = !settings.uiSoundsEnabled;
                onUpdateSettings({ uiSoundsEnabled: next });
                if (next && settings.soundEnabled) playSoundEffect('toggle');
              }}
              className="fovea-control inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold"
              style={{
                backgroundColor: settings.uiSoundsEnabled ? 'var(--secondary-soft)' : 'var(--bg-canvas)',
                color: settings.uiSoundsEnabled ? 'var(--secondary)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              UI Sound Effects: {settings.uiSoundsEnabled ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.hapticsEnabled}
              onClick={() => {
                const next = !settings.hapticsEnabled;
                onUpdateSettings({ hapticsEnabled: next });
                if (next) triggerHaptic('toggle', true);
              }}
              title={
                isHapticsSupported()
                  ? 'Tactile vibration feedback on taps and completions'
                  : 'Tactile vibration when supported by your device browser'
              }
              className="fovea-control inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold"
              style={{
                backgroundColor: settings.hapticsEnabled ? 'var(--tertiary-soft)' : 'var(--bg-canvas)',
                color: settings.hapticsEnabled ? 'var(--tertiary)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <ThemeIcon
                icon={IconDeviceMobileVibration}
                size={16}
                tone={settings.hapticsEnabled ? 'tertiary' : 'muted'}
              />
              Haptics: {settings.hapticsEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSendTestNotification}
            className="fovea-control h-10 px-4 text-xs font-semibold"
            style={{ backgroundColor: 'var(--tertiary)', color: 'var(--on-tertiary)' }}
          >
            Send Test Notification
          </button>
        </div>

        {/* Offline Focus Soundscapes */}
        <div
          className="space-y-3 pt-4"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <ThemeIcon icon={IconHeadphones} size={15} tone="secondary" />
                Offline Focus Soundscapes
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Synthesized locally in your browser with Web Audio — zero downloads
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                Vol {Math.round(settings.ambientVolume * 100)}%
              </span>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={settings.ambientVolume}
                aria-label="Settings ambient soundscape volume"
                onChange={(e) => onUpdateSettings({ ambientVolume: Number(e.target.value) })}
                className="w-28 accent-[var(--secondary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {AMBIENT_SOUNDS.map((sound) => {
              const active = settings.soundEnabled && settings.ambientSound === sound.id;
              const SoundIcon = SETTINGS_SOUND_ICONS[sound.id];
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
                  className="fovea-control flex flex-col items-center gap-1 px-2.5 py-2.5 text-center text-xs font-semibold"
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
                    size={17}
                    tone={active ? 'secondary' : 'muted'}
                    duotone={active}
                  />
                  <span>{sound.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Data Management */}
      <section className="fovea-surface space-y-4 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Data Management</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            100% browser-local storage (study_sprint_v1_state) · zero servers, zero accounts
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileImport}
          className="sr-only"
          aria-label="Import JSON backup file"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="fovea-control inline-flex h-11 items-center gap-2 px-4 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ThemeIcon icon={IconDatabaseExport} size={17} tone="primary" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="fovea-control inline-flex h-11 items-center gap-2 px-4 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ThemeIcon icon={IconFileSpreadsheet} size={17} tone="secondary" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="fovea-control inline-flex h-11 items-center gap-2 px-4 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <ThemeIcon icon={IconDatabaseImport} size={17} tone="tertiary" />
            Import JSON
          </button>

          <button
            type="button"
            onClick={onLoadDemoData}
            className="fovea-control inline-flex h-11 items-center gap-2 px-4 text-xs font-semibold"
            style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
          >
            Load Demo Data (Riya)
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="fovea-control ml-auto inline-flex h-11 items-center gap-2 px-4 text-xs font-semibold"
            style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
          >
            <ThemeIcon icon={IconTrash} size={16} tone="danger" />
            Clear All Data
          </button>
        </div>
      </section>

      {/* Import Merge vs Replace Dialog */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-dialog-title"
        >
          <div className="fovea-elevated w-full max-w-md p-6">
            <h2 id="import-dialog-title" className="font-display text-lg font-bold">
              Import Study Sprint Backup
            </h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Validated <strong className="font-mono-num">{pendingImport.sessions.length}</strong>{' '}
              sessions and <strong className="font-mono-num">{pendingImport.exams.length}</strong>{' '}
              exams. How would you like to apply this backup?
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="fovea-control h-10 px-4 text-xs font-medium"
                style={{ backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportState(pendingImport, 'merge');
                  setPendingImport(null);
                }}
                className="fovea-control h-10 px-4 text-xs font-semibold"
                style={{ backgroundColor: 'var(--secondary)', color: 'var(--on-secondary)' }}
              >
                Merge Non-Duplicates
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportState(pendingImport, 'replace');
                  setPendingImport(null);
                }}
                className="fovea-control h-10 px-4 text-xs font-semibold"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
              >
                Replace All Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Data Confirmation Dialog */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-data-title"
        >
          <div className="fovea-elevated w-full max-w-md p-6">
            <h2 id="clear-data-title" className="font-display text-lg font-bold">
              Clear All Local Study Data?
            </h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              This permanently removes all saved sessions, exams, and custom subjects from this browser. Export a JSON backup first if you want a copy.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="fovea-control h-10 px-4 text-xs font-medium"
                style={{ backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearOpen(false);
                  onClearAllData();
                }}
                className="fovea-control h-10 px-4 text-xs font-semibold"
                style={{ backgroundColor: 'var(--danger)', color: '#FFFFFF' }}
              >
                Yes, Clear Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
