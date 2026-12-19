import React, { useEffect, useRef, useState } from 'react';
import {
  IconBell,
  IconCalendarEvent,
  IconClockPlay,
  IconCloudRain,
  IconFlame,
  IconFlameFilled,
  IconFocus2,
  IconHeadphones,
  IconHistory,
  IconLayoutDashboard,
  IconMoon,
  IconMusic,
  IconPalette,
  IconRipple,
  IconSettings,
  IconSun,
  IconVolume,
  IconVolumeOff,
  IconWaveSine,
} from '@tabler/icons-react';
import type { IconProps } from '@tabler/icons-react';
import {
  AmbientSoundId,
  ColorMode,
  NavView,
  PALETTE_METAS,
  PaletteId,
  SessionModalPrefill,
  SmartAlert,
  UserSettings,
} from '../types/fovea';
import type { StudyStreakInfo } from '../utils/analytics';
import { AMBIENT_SOUNDS, playSoundEffect } from '../utils/audio';
import { NotificationsPopover } from './NotificationsPopover';
import { ThemeIcon } from './ThemeIcon';

interface LayoutShellProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  palette: PaletteId;
  colorMode: ColorMode;
  onSelectPalette: (palette: PaletteId) => void;
  onToggleColorMode: () => void;
  soundEnabled: boolean;
  uiSoundsEnabled: boolean;
  hapticsEnabled: boolean;
  ambientSound: AmbientSoundId;
  ambientVolume: number;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  alerts: SmartAlert[];
  streak: StudyStreakInfo;
  onOpenLogModal: (prefill?: SessionModalPrefill) => void;
  children: React.ReactNode;
}

const SOUND_ICON_MAP: Record<AmbientSoundId, React.ComponentType<IconProps>> = {
  off: IconVolumeOff,
  rain: IconCloudRain,
  brown: IconWaveSine,
  fireplace: IconFlame,
  waves: IconRipple,
  drone: IconMusic,
};

interface NavItemConfig {
  id: NavView;
  label: string;
  shortLabel: string;
  title: string;
  icon: React.ComponentType<IconProps>;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', title: 'Dashboard', icon: IconLayoutDashboard },
  { id: 'history', label: 'History', shortLabel: 'History', title: 'History', icon: IconHistory },
  { id: 'timer', label: 'Focus Timer', shortLabel: 'Focus', title: 'Focus Timer', icon: IconClockPlay },
  { id: 'exams', label: 'Exams', shortLabel: 'Exams', title: 'Exams', icon: IconCalendarEvent },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', title: 'Settings', icon: IconSettings },
];

export function LayoutShell({
  activeView,
  onSelectView,
  palette,
  colorMode,
  onSelectPalette,
  onToggleColorMode,
  soundEnabled,
  uiSoundsEnabled,
  hapticsEnabled,
  ambientSound,
  ambientVolume,
  onUpdateSettings,
  alerts,
  streak,
  onOpenLogModal,
  children,
}: LayoutShellProps) {
  const [paletteMenuOpen, setPaletteMenuOpen] = useState(false);
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];
  const activePaletteMeta = PALETTE_METAS.find((p) => p.id === palette) ?? PALETTE_METAS[0];
  const urgentAlertCount = alerts.filter((a) => a.kind !== 'weekly_met').length;
  const ambientActive = soundEnabled && ambientSound !== 'off';

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0 });
  }, [activeView]);

  useEffect(() => {
    if (!paletteMenuOpen && !soundMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setPaletteMenuOpen(false);
      }
      if (soundRef.current && !soundRef.current.contains(e.target as Node)) {
        setSoundMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaletteMenuOpen(false);
        setSoundMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [paletteMenuOpen, soundMenuOpen]);

  return (
    <div className="relative z-10 flex h-dvh w-full flex-col overflow-hidden lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop Fixed 240px Left Sidebar (>= 1024px) */}
      <aside
        aria-label="Primary navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col lg:flex"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderRight: '1px solid var(--border-subtle)',
          backdropFilter: 'blur(var(--surface-blur))',
          WebkitBackdropFilter: 'blur(var(--surface-blur))',
        }}
      >
        {/* Brand Header */}
        <div
          className="flex h-16 items-center gap-2.5 px-5"
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--primary-soft)' }}
          >
            <ThemeIcon icon={IconFocus2} size={21} tone="primary" duotone />
          </div>
          <span className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap">
            Study Sprint
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={active ? 'page' : undefined}
                className="fovea-control fovea-focus-ring flex h-11 w-full items-center gap-3 px-3 text-sm font-medium whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                  color: active ? 'var(--primary)' : 'var(--text-secondary)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                <ThemeIcon
                  icon={item.icon}
                  size={19}
                  tone={active ? 'primary' : 'muted'}
                  duotone={active}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Environment Footer Note */}
        <div
          className="p-4"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onSelectView('settings')}
            className="fovea-control flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{activePaletteMeta.name}</p>
              <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {activePaletteMeta.subtitle}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
              {(colorMode === 'dark'
                ? activePaletteMeta.darkSwatches
                : activePaletteMeta.lightSwatches
              ).map((hex) => (
                <span key={hex} className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hex }} />
              ))}
            </div>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:pl-[240px]">
        {/* Top Bar (Desktop 64px / Mobile 56px) */}
        <header
          className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 px-3.5 sm:px-5 lg:sticky lg:top-0 lg:h-16 lg:px-7"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            backdropFilter: 'blur(var(--surface-blur))',
            WebkitBackdropFilter: 'blur(var(--surface-blur))',
          }}
        >
          {/* Left: Mobile Brand Wordmark / Desktop View Title */}
          <div className="flex min-w-0 items-center gap-2 overflow-hidden">
            <span className="flex min-w-0 items-center gap-1.5 lg:hidden">
              <span className="shrink-0">
                <ThemeIcon icon={IconFocus2} size={19} tone="primary" duotone />
              </span>
              <span className="font-display truncate text-[15px] font-extrabold tracking-tight">
                Study Sprint
              </span>
            </span>
            <span className="hidden font-display text-base font-bold tracking-tight whitespace-nowrap lg:inline">
              {currentNav.title}
            </span>
          </div>

          {/* Right Controls: Mobile stays calm (Streak, Bell, Settings); sm+ adds Sound, Palette & Mode */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Live Daily Flame Streak Indicator */}
            <button
              type="button"
              onClick={() => onSelectView('dashboard')}
              title={
                streak.litToday
                  ? `${streak.currentStreak}-day streak lit today (Best: ${streak.bestStreak}d)`
                  : `${streak.currentStreak}-day streak`
              }
              aria-label={`Daily streak: ${streak.currentStreak} ${streak.currentStreak === 1 ? 'day' : 'days'}, ${streak.litToday ? 'lit today' : 'unlit today'}`}
              className="fovea-control fovea-focus-ring inline-flex h-9 items-center gap-1 px-2 sm:h-10 sm:gap-1.5 sm:px-2.5"
              style={{
                backgroundColor: streak.litToday ? 'rgba(249, 115, 22, 0.12)' : 'var(--bg-canvas)',
                border: streak.litToday
                  ? '1px solid rgba(249, 115, 22, 0.34)'
                  : '1px solid var(--border-subtle)',
                boxShadow: streak.litToday ? '0 0 12px rgba(249, 115, 22, 0.18)' : 'none',
              }}
            >
              {streak.litToday ? (
                <IconFlameFilled
                  size={18}
                  aria-hidden="true"
                  className="streak-flame-lit streak-flame-today shrink-0"
                />
              ) : (
                <IconFlame
                  size={18}
                  stroke={1.7}
                  aria-hidden="true"
                  className="shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                />
              )}
              <span
                className="font-mono-num text-xs font-bold whitespace-nowrap"
                style={{ color: streak.litToday ? '#EA580C' : 'var(--text-secondary)' }}
              >
                {streak.currentStreak}d
              </span>
            </button>

            {/* Quick Sound & Ambient Soundscape Popover (sm+ top bar; also in Focus Timer & Settings on mobile) */}
            <div ref={soundRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setSoundMenuOpen((o) => !o);
                  setPaletteMenuOpen(false);
                  setNotifOpen(false);
                }}
                aria-label="Open sound and ambient soundscape controls"
                aria-expanded={soundMenuOpen}
                className="fovea-control fovea-focus-ring flex h-10 items-center justify-center gap-1.5 px-2.5"
                style={{
                  backgroundColor:
                    soundMenuOpen || ambientActive ? 'var(--secondary-soft)' : 'var(--bg-canvas)',
                  border: ambientActive
                    ? '1px solid color-mix(in srgb, var(--secondary) 38%, var(--border-subtle))'
                    : '1px solid var(--border-subtle)',
                }}
              >
                <ThemeIcon
                  icon={!soundEnabled ? IconVolumeOff : ambientActive ? IconHeadphones : IconVolume}
                  size={18}
                  tone={!soundEnabled ? 'muted' : ambientActive ? 'secondary' : 'primary'}
                  duotone={ambientActive || soundMenuOpen}
                />
                {ambientActive && (
                  <span
                    className="hidden text-xs font-semibold whitespace-nowrap md:inline"
                    style={{ color: 'var(--secondary)' }}
                  >
                    {AMBIENT_SOUNDS.find((s) => s.id === ambientSound)?.shortLabel}
                  </span>
                )}
              </button>

              {soundMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Sound controls"
                  className="fovea-elevated fovea-popover-enter absolute top-12 right-0 z-50 w-72 space-y-3 p-3.5"
                  style={{ border: '1px solid var(--border-strong)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold">Sounds &amp; Focus Audio</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !soundEnabled;
                        onUpdateSettings({ soundEnabled: next });
                        if (next) playSoundEffect('toggle');
                      }}
                      className="fovea-control px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: soundEnabled ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                        color: soundEnabled ? 'var(--primary)' : 'var(--text-muted)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {soundEnabled ? 'Sound On' : 'Muted'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {AMBIENT_SOUNDS.map((item) => {
                      const active = soundEnabled && ambientSound === item.id;
                      const SoundIcon = SOUND_ICON_MAP[item.id];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onUpdateSettings({
                              soundEnabled: item.id === 'off' ? soundEnabled : true,
                              ambientSound: item.id,
                            });
                            if (item.id === 'off' && soundEnabled && uiSoundsEnabled) {
                              playSoundEffect('tap');
                            }
                          }}
                          className="fovea-control flex flex-col items-center gap-1 px-2 py-2 text-[11px] font-semibold"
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
                            size={16}
                            tone={active ? 'secondary' : 'muted'}
                            duotone={active}
                          />
                          <span>{item.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span style={{ color: 'var(--text-muted)' }}>Ambient Volume</span>
                      <span className="font-mono-num font-semibold">
                        {Math.round(ambientVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={ambientVolume}
                      aria-label="Ambient soundscape volume"
                      onChange={(e) => onUpdateSettings({ ambientVolume: Number(e.target.value) })}
                      className="w-full accent-[var(--secondary)]"
                    />
                  </div>

                  <div
                    className="space-y-2 pt-2.5 text-xs"
                    style={{ borderTop: '1px solid var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>UI Click &amp; Chime Effects</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={uiSoundsEnabled}
                        aria-label="UI Click & Chime Effects"
                        onClick={() => {
                          const next = !uiSoundsEnabled;
                          onUpdateSettings({ uiSoundsEnabled: next });
                          if (next && soundEnabled) playSoundEffect('toggle');
                        }}
                        className="fovea-control px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: uiSoundsEnabled ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                          color: uiSoundsEnabled ? 'var(--primary)' : 'var(--text-muted)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        {uiSoundsEnabled ? 'On' : 'Off'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>Touch Haptics</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={hapticsEnabled}
                        aria-label="Touch Haptics"
                        onClick={() => onUpdateSettings({ hapticsEnabled: !hapticsEnabled })}
                        className="fovea-control px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: hapticsEnabled ? 'var(--tertiary-soft)' : 'var(--bg-canvas)',
                          color: hapticsEnabled ? 'var(--tertiary)' : 'var(--text-muted)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        {hapticsEnabled ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Environment Palette Switcher (sm+ top bar; also in Settings on mobile) */}
            <div ref={paletteRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setPaletteMenuOpen((o) => !o);
                  setSoundMenuOpen(false);
                  setNotifOpen(false);
                }}
                aria-label="Switch study environment palette"
                aria-expanded={paletteMenuOpen}
                className="fovea-control fovea-focus-ring flex h-11 w-11 items-center justify-center sm:h-10 sm:w-auto sm:gap-1.5 sm:px-2.5"
                style={{
                  backgroundColor: paletteMenuOpen ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ThemeIcon
                  icon={IconPalette}
                  size={18}
                  tone={paletteMenuOpen ? 'primary' : 'secondary'}
                  duotone={paletteMenuOpen}
                />
                <span className="hidden text-xs font-semibold whitespace-nowrap md:inline">
                  {activePaletteMeta.name.split(' ')[0]}
                </span>
              </button>

              {paletteMenuOpen && (
                <div
                  role="menu"
                  aria-label="Study environments"
                  className="fovea-elevated fovea-popover-enter absolute top-12 right-0 z-50 w-64 space-y-1 p-2"
                  style={{ border: '1px solid var(--border-strong)' }}
                >
                  {PALETTE_METAS.map((meta) => {
                    const selected = palette === meta.id;
                    const swatches =
                      colorMode === 'dark' ? meta.darkSwatches : meta.lightSwatches;
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          onSelectPalette(meta.id);
                          setPaletteMenuOpen(false);
                        }}
                        className="fovea-control flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                        style={{
                          backgroundColor: selected ? 'var(--primary-soft)' : 'transparent',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{meta.name}</p>
                          <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {meta.subtitle}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
                          {swatches.map((hex) => (
                            <span
                              key={hex}
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Light / Dark Toggle (sm+ top bar; also in Settings on mobile) */}
            <button
              type="button"
              onClick={onToggleColorMode}
              aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="fovea-control fovea-focus-ring hidden h-10 w-10 items-center justify-center sm:flex"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <ThemeIcon
                icon={colorMode === 'dark' ? IconSun : IconMoon}
                size={18}
                tone="tertiary"
                duotone
              />
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              data-notifications-trigger="true"
              onClick={() => {
                setNotifOpen((o) => !o);
                setPaletteMenuOpen(false);
              }}
              aria-label={`Open smart alerts (${urgentAlertCount} active)`}
              aria-expanded={notifOpen}
              className="fovea-control fovea-focus-ring relative flex h-9 w-9 items-center justify-center sm:h-10 sm:w-10"
              style={{
                backgroundColor: notifOpen ? 'var(--tertiary-soft)' : 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <ThemeIcon
                icon={IconBell}
                size={18}
                tone={urgentAlertCount > 0 ? 'tertiary' : 'muted'}
                duotone={notifOpen}
              />
              {urgentAlertCount > 0 && (
                <span
                  className="font-mono-num absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--tertiary)', color: 'var(--on-tertiary)' }}
                >
                  {urgentAlertCount}
                </span>
              )}
            </button>

            {/* Mobile Top-Right Settings Button */}
            <button
              type="button"
              onClick={() => {
                setPaletteMenuOpen(false);
                setSoundMenuOpen(false);
                setNotifOpen(false);
                onSelectView('settings');
              }}
              aria-label="Settings"
              aria-current={activeView === 'settings' ? 'page' : undefined}
              className="fovea-control fovea-focus-ring flex h-9 w-9 items-center justify-center sm:h-10 sm:w-10 lg:hidden"
              style={{
                backgroundColor: activeView === 'settings' ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                border: activeView === 'settings'
                  ? '1px solid var(--primary)'
                  : '1px solid var(--border-subtle)',
              }}
            >
              <ThemeIcon
                icon={IconSettings}
                size={18}
                tone={activeView === 'settings' ? 'primary' : 'muted'}
                duotone={activeView === 'settings'}
              />
            </button>
          </div>
        </header>

        {/* Notifications Popover */}
        <NotificationsPopover
          isOpen={notifOpen}
          alerts={alerts}
          onClose={() => setNotifOpen(false)}
          onLogSubject={(prefill) => onOpenLogModal(prefill)}
          onStartFocus={() => onSelectView('timer')}
        />

        {/* Scrollable Content Viewport */}
        <main
          ref={mainRef}
          className="min-h-0 w-full flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible"
        >
          <div
            key={activeView}
            className="fovea-view-enter mx-auto w-full max-w-[1280px] px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pt-7 lg:pb-24"
          >
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (always visible immediately at bottom of vertical mobile viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe z-30 grid min-h-[58px] w-full shrink-0 grid-cols-4 items-center lg:hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderTop: '1px solid var(--border-subtle)',
          backdropFilter: 'blur(var(--surface-blur))',
          WebkitBackdropFilter: 'blur(var(--surface-blur))',
        }}
      >
        {NAV_ITEMS.filter((item) => item.id !== 'settings').map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className="fovea-focus-ring relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 transition-all duration-150 active:scale-90"
              style={{
                color: active ? 'var(--primary)' : 'var(--text-muted)',
              }}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 h-0.5 rounded-full transition-all duration-200 ${
                  active ? 'w-6 opacity-100' : 'w-0 opacity-0'
                }`}
                style={{ backgroundColor: 'var(--primary)' }}
              />
              <span
                className={`transition-transform duration-150 ${
                  active ? '-translate-y-0.5 scale-110' : 'scale-100'
                }`}
              >
                <ThemeIcon
                  icon={item.icon}
                  size={20}
                  tone={active ? 'primary' : 'muted'}
                  duotone={active}
                />
              </span>
              <span className="max-w-full truncate text-[10px] font-semibold leading-none">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
