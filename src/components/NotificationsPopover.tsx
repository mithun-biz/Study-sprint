import { useEffect, useRef } from 'react';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBell,
  IconCheck,
  IconFlame,
  IconPlayerPlay,
  IconTargetArrow,
  IconX,
} from '@tabler/icons-react';
import { SessionModalPrefill, SmartAlert } from '../types/fovea';
import { ThemeIcon } from './ThemeIcon';

interface NotificationsPopoverProps {
  isOpen: boolean;
  alerts: SmartAlert[];
  onClose: () => void;
  onLogSubject: (prefill: SessionModalPrefill) => void;
  onStartFocus: () => void;
}

export function NotificationsPopover({
  isOpen,
  alerts,
  onClose,
  onLogSubject,
  onStartFocus,
}: NotificationsPopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (target.closest('[data-notifications-trigger="true"]')) return;
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Smart alerts notifications"
      className="fovea-elevated fovea-popover-enter fixed top-14 right-3 z-50 w-[min(370px,calc(100vw-24px))] overflow-hidden lg:top-16 lg:right-6"
      style={{ border: '1px solid var(--border-strong)' }}
    >
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <ThemeIcon icon={IconBell} size={17} tone="tertiary" duotone />
          <h2 className="font-display text-sm font-bold">Smart Alerts</h2>
          <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
            · {alerts.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notifications"
          className="fovea-control flex h-8 w-8 items-center justify-center"
          style={{ backgroundColor: 'var(--bg-canvas)' }}
        >
          <ThemeIcon icon={IconX} size={15} tone="muted" />
        </button>
      </div>

      <div className="max-h-[65dvh] divide-y overflow-y-auto" style={{ borderColor: 'var(--border-subtle)' }}>
        {alerts.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold">All clear</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Log study sessions or exams and live date-aware alerts will appear here.
            </p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div key={alert.id} className="space-y-2 p-4" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-start gap-2.5">
                <ThemeIcon
                  icon={
                    alert.kind === 'weekly_gap'
                      ? IconTargetArrow
                      : alert.kind === 'weekly_met'
                        ? IconCheck
                        : alert.kind === 'streak_guardian'
                          ? IconFlame
                          : IconAlertTriangle
                  }
                  size={17}
                  tone={alert.severity}
                  duotone
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold">{alert.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {alert.message}
                  </p>
                  {alert.playfulNote && (
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {alert.playfulNote}
                    </p>
                  )}
                </div>
              </div>

              {alert.actionLabel && (
                <div className="pl-7">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (alert.actionType === 'log_subject' && alert.subject) {
                        onLogSubject({ subject: alert.subject });
                      } else if (alert.actionType === 'start_focus') {
                        onStartFocus();
                      }
                    }}
                    className="fovea-control inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--primary-soft)',
                      color: 'var(--primary)',
                    }}
                  >
                    {alert.actionType === 'start_focus' ? (
                      <ThemeIcon icon={IconPlayerPlay} size={13} tone="primary" />
                    ) : (
                      <ThemeIcon icon={IconArrowRight} size={13} tone="primary" />
                    )}
                    {alert.actionLabel}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
