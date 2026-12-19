import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import {
  CONFIDENCE_LABELS,
  ConfidenceLevel,
  SessionModalPrefill,
  StudySession,
} from '../types/fovea';
import {
  addDaysLocal,
  from24hTime,
  getCurrentTime24h,
  getMonthCalendarGrid,
  getMonthLabel,
  getTodayLocal,
  parseDateParts,
  to24hTime,
  validateStudyLogDate,
} from '../utils/dateUtils';
import { triggerHaptic } from '../utils/haptics';
import { ThemeIcon } from './ThemeIcon';

interface SessionModalProps {
  isOpen: boolean;
  editingSession: StudySession | null;
  prefill?: SessionModalPrefill | null;
  subjects: string[];
  hapticsEnabled?: boolean;
  onAddCustomSubject: (subject: string) => void;
  onSave: (data: {
    id?: string;
    date: string;
    startTime: string;
    subject: string;
    topic?: string;
    minutes: number;
    confidence: ConfidenceLevel;
  }) => void;
  onClose: () => void;
}

const WHEEL_MINUTES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 120, 150, 180];
const QUICK_PRESETS = [15, 30, 45, 60];
const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);

export function SessionModal({
  isOpen,
  editingSession,
  prefill,
  subjects,
  hapticsEnabled = true,
  onAddCustomSubject,
  onSave,
  onClose,
}: SessionModalProps) {
  const todayStr = getTodayLocal();

  const [dateInput, setDateInput] = useState(todayStr);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calYear, setCalYear] = useState(() => parseDateParts(todayStr)?.year ?? 2026);
  const [calMonth, setCalMonth] = useState(() => (parseDateParts(todayStr)?.month ?? 1) - 1);

  const [hour12, setHour12] = useState(12);
  const [minuteClock, setMinuteClock] = useState(0);
  const [period, setPeriod] = useState<'AM' | 'PM'>('PM');

  const [subject, setSubject] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [customSubjectDraft, setCustomSubjectDraft] = useState('');
  const [topic, setTopic] = useState('');
  const [minutesInput, setMinutesInput] = useState('30');
  const [confidence, setConfidence] = useState<ConfidenceLevel>(3);

  const [errors, setErrors] = useState<{
    date?: string;
    subject?: string;
    minutes?: string;
    confidence?: string;
  }>({});

  const wheelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const nowToday = getTodayLocal();
    const initialDate = editingSession?.date ?? prefill?.date ?? nowToday;
    const initialTime = editingSession?.startTime ?? prefill?.startTime ?? getCurrentTime24h();
    const parsedTime = from24hTime(initialTime);
    const parsedDate = parseDateParts(initialDate) ?? parseDateParts(nowToday);

    setDateInput(initialDate);
    setCalendarOpen(false);
    if (parsedDate) {
      setCalYear(parsedDate.year);
      setCalMonth(parsedDate.month - 1);
    }

    setHour12(parsedTime.hour12);
    setMinuteClock(parsedTime.minute);
    setPeriod(parsedTime.period);

    setSubject(editingSession?.subject ?? prefill?.subject ?? subjects[0] ?? 'Maths');
    setAddingCustom(false);
    setCustomSubjectDraft('');
    setTopic(editingSession?.topic ?? prefill?.topic ?? '');
    setMinutesInput(String(editingSession?.minutes ?? prefill?.minutes ?? 30));
    setConfidence(editingSession?.confidence ?? prefill?.confidence ?? 3);
    setErrors({});
  }, [isOpen, editingSession, prefill, subjects]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const calendarCells = useMemo(
    () => getMonthCalendarGrid(calYear, calMonth, todayStr),
    [calYear, calMonth, todayStr]
  );

  if (!isOpen) return null;

  const isFocusSessionLog = !editingSession && Boolean(prefill?.fromFocusTimer);
  const recordedFocusMinutes = Math.max(
    1,
    Math.min(1440, Math.round(prefill?.minutes ?? 1))
  );

  const validateMinutes = (raw: string): { valid: boolean; value?: number; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { valid: false, error: 'Please enter how many minutes you studied (1–1440).' };
    }
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return { valid: false, error: 'Minutes must be a whole number (no letters or symbols).' };
    }
    const num = Number(trimmed);
    if (!Number.isInteger(num)) {
      return { valid: false, error: 'Minutes must be a whole number without decimals.' };
    }
    if (num < 1) {
      return { valid: false, error: 'Minutes must be at least 1.' };
    }
    if (num > 1440) {
      return { valid: false, error: 'Minutes cannot exceed 1440 (24 hours).' };
    }
    return { valid: true, value: num };
  };

  const handleCreateCustomSubject = () => {
    const clean = customSubjectDraft.trim();
    if (!clean) return;
    onAddCustomSubject(clean);
    setSubject(clean);
    setCustomSubjectDraft('');
    setAddingCustom(false);
    setErrors((prev) => ({ ...prev, subject: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};

    const dateCheck = validateStudyLogDate(dateInput, getTodayLocal());
    if (!dateCheck.valid) {
      nextErrors.date = dateCheck.error;
    }

    const cleanSubject = subject.trim();
    if (!cleanSubject) {
      nextErrors.subject = 'Please select or add a subject.';
    }

    const minsCheck = isFocusSessionLog
      ? { valid: true, value: recordedFocusMinutes }
      : validateMinutes(minutesInput);
    if (!minsCheck.valid) {
      nextErrors.minutes = minsCheck.error;
    }

    if (![1, 2, 3, 4, 5].includes(confidence)) {
      nextErrors.confidence = 'Please choose a confidence rating from 1 to 5.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      id: editingSession?.id,
      date: dateInput.trim(),
      startTime: to24hTime(hour12, minuteClock, period),
      subject: cleanSubject,
      topic: topic.trim() || undefined,
      minutes: minsCheck.value!,
      confidence,
    });
  };

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  const parsedMinutesNum = Number(minutesInput);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fovea-elevated fovea-modal-enter flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl">
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        >
          <div>
            <h2 id="session-modal-title" className="font-display text-lg font-bold tracking-tight">
              {editingSession
                ? 'Edit Study Session'
                : isFocusSessionLog
                  ? 'Save Focus Session'
                  : 'Log Study Session'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {isFocusSessionLog
                ? `Tracked ${recordedFocusMinutes} min automatically · rate your confidence to save`
                : 'Stored locally in your browser · instant analytics recalculation'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session modal"
            className="fovea-control fovea-focus-ring flex h-11 w-11 items-center justify-center hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            <ThemeIcon icon={IconX} size={20} tone="muted" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form id="session-log-form" onSubmit={handleSubmit} noValidate className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Date & Time Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Date Field + Calendar Picker */}
            <div className="relative">
              <label
                htmlFor="session-date-input"
                className="mb-1.5 block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Study Date (YYYY-MM-DD)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="session-date-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="YYYY-MM-DD"
                  value={dateInput}
                  onChange={(e) => {
                    setDateInput(e.target.value);
                    if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  aria-invalid={Boolean(errors.date)}
                  className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    const p = parseDateParts(dateInput);
                    if (p) {
                      setCalYear(p.year);
                      setCalMonth(p.month - 1);
                    }
                    setCalendarOpen((o) => !o);
                  }}
                  aria-label="Toggle calendar date picker"
                  aria-expanded={calendarOpen}
                  className="fovea-control fovea-focus-ring flex h-11 w-11 shrink-0 items-center justify-center"
                  style={{
                    backgroundColor: calendarOpen ? 'var(--primary-soft)' : 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <ThemeIcon
                    icon={IconCalendar}
                    size={19}
                    tone={calendarOpen ? 'primary' : 'default'}
                    duotone={calendarOpen}
                  />
                </button>
              </div>
              {errors.date && (
                <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  {errors.date}
                </p>
              )}

              {/* Interactive Calendar Popover */}
              {calendarOpen && (
                <div
                  className="fovea-elevated mt-2 p-3"
                  style={{ border: '1px solid var(--border-strong)' }}
                >
                  <div className="mb-2 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="Previous month"
                      className="fovea-control flex h-9 w-9 items-center justify-center hover:opacity-80"
                      style={{ backgroundColor: 'var(--bg-canvas)' }}
                    >
                      <ThemeIcon icon={IconChevronLeft} size={16} />
                    </button>
                    <span className="font-mono-num text-xs font-semibold">
                      {getMonthLabel(calYear, calMonth)}
                    </span>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="Next month"
                      className="fovea-control flex h-9 w-9 items-center justify-center hover:opacity-80"
                      style={{ backgroundColor: 'var(--bg-canvas)' }}
                    >
                      <ThemeIcon icon={IconChevronRight} size={16} />
                    </button>
                  </div>

                  <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd) => (
                      <div key={wd} className="py-1">
                        {wd}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-0.5">
                    {calendarCells.map((cell) => {
                      const isSelected = cell.dateStr === dateInput.trim();
                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          disabled={cell.isFuture}
                          onClick={() => {
                            setDateInput(cell.dateStr);
                            setErrors((prev) => ({ ...prev, date: undefined }));
                            setCalendarOpen(false);
                          }}
                          className="font-mono-num flex h-8 w-full items-center justify-center rounded-md text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-30"
                          style={{
                            backgroundColor: isSelected
                              ? 'var(--primary)'
                              : cell.isToday
                                ? 'var(--primary-soft)'
                                : 'transparent',
                            color: isSelected
                              ? 'var(--on-primary)'
                              : cell.inMonth
                                ? 'var(--text-primary)'
                                : 'var(--text-muted)',
                            fontWeight: isSelected || cell.isToday ? 600 : 400,
                          }}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setDateInput(todayStr);
                        setErrors((prev) => ({ ...prev, date: undefined }));
                        setCalendarOpen(false);
                      }}
                      className="text-xs font-semibold hover:underline"
                      style={{ color: 'var(--primary)' }}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDateInput(addDaysLocal(todayStr, -1));
                        setErrors((prev) => ({ ...prev, date: undefined }));
                        setCalendarOpen(false);
                      }}
                      className="text-xs font-medium hover:underline"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Yesterday
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Clock Time Selector */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                <ThemeIcon icon={IconClock} size={14} tone="secondary" />
                Time of Day
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Study start hour"
                  value={hour12}
                  onChange={(e) => setHour12(Number(e.target.value))}
                  className="fovea-input font-mono-num h-11 flex-1 px-2 text-sm"
                >
                  {HOURS_12.map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}
                    </option>
                  ))}
                </select>
                <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--text-muted)' }}>
                  :
                </span>
                <select
                  aria-label="Study start minute"
                  value={minuteClock}
                  onChange={(e) => setMinuteClock(Number(e.target.value))}
                  className="fovea-input font-mono-num h-11 flex-1 px-2 text-sm"
                >
                  {MINUTES_60.map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, '0')}
                    </option>
                  ))}
                </select>
                <div
                  className="flex h-11 shrink-0 overflow-hidden"
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {(['AM', 'PM'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className="font-mono-num px-2.5 text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: period === p ? 'var(--primary)' : 'var(--bg-elevated)',
                        color: period === p ? 'var(--on-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Subject Selection + Inline Custom Subject */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="session-subject-select"
                className="text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Subject
              </label>
              <button
                type="button"
                onClick={() => setAddingCustom((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                style={{ color: 'var(--primary)' }}
              >
                <ThemeIcon icon={IconPlus} size={14} tone="primary" />
                {addingCustom ? 'Cancel custom' : 'Add custom subject'}
              </button>
            </div>

            {addingCustom && (
              <div className="mb-2.5 flex items-center gap-2">
                <input
                  type="text"
                  value={customSubjectDraft}
                  onChange={(e) => setCustomSubjectDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateCustomSubject();
                    }
                  }}
                  placeholder="e.g., Economics, Biology..."
                  aria-label="New custom subject name"
                  className="fovea-input h-10 flex-1 px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={handleCreateCustomSubject}
                  className="fovea-control h-10 px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--secondary)', color: 'var(--on-secondary)' }}
                >
                  Add
                </button>
              </div>
            )}

            <select
              id="session-subject-select"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
              }}
              aria-invalid={Boolean(errors.subject)}
              className="fovea-input h-11 w-full px-3 text-sm"
            >
              <option value="">Select a subject...</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
            {errors.subject && (
              <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {errors.subject}
              </p>
            )}
          </div>

          {/* Optional Topic */}
          <div>
            <label
              htmlFor="session-topic-input"
              className="mb-1.5 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Topic <span className="font-normal" style={{ color: 'var(--text-muted)' }}>(optional)</span>
            </label>
            <input
              id="session-topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Algebra, Organic Chemistry, Essay Outline"
              className="fovea-input h-11 w-full px-3 text-sm"
            />
          </div>

          {/* Minutes Studied — omitted for completed Focus Timer sessions since duration is already tracked */}
          {isFocusSessionLog ? (
            <div
              className="flex items-center justify-between gap-3 rounded-xl px-4 py-3"
              style={{
                backgroundColor: 'var(--secondary-soft)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <ThemeIcon icon={IconClock} size={18} tone="secondary" duotone />
                <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Focus Duration Tracked
                </span>
              </div>
              <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--secondary)' }}>
                {recordedFocusMinutes} {recordedFocusMinutes === 1 ? 'min' : 'mins'}
              </span>
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="session-minutes-input"
                  className="text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Minutes Studied
                </label>
                <div className="flex items-center gap-1.5">
                  {QUICK_PRESETS.map((preset) => {
                    const active = parsedMinutesNum === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick', hapticsEnabled);
                          setMinutesInput(String(preset));
                          setErrors((prev) => ({ ...prev, minutes: undefined }));
                        }}
                        className={`fovea-control font-mono-num px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          active ? 'scale-[1.03]' : ''
                        }`}
                        style={{
                          backgroundColor: active ? 'var(--primary)' : 'var(--bg-canvas)',
                          color: active ? 'var(--on-primary)' : 'var(--text-secondary)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        {preset}m
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <input
                  id="session-minutes-input"
                  type="text"
                  inputMode="numeric"
                  value={minutesInput}
                  onChange={(e) => {
                    setMinutesInput(e.target.value);
                    if (errors.minutes) setErrors((prev) => ({ ...prev, minutes: undefined }));
                  }}
                  aria-invalid={Boolean(errors.minutes)}
                  placeholder="30"
                  className="fovea-input font-mono-num h-11 w-28 px-3 text-sm font-semibold"
                />
                <div
                  ref={wheelRef}
                  aria-label="Scrollable minutes selector"
                  className="minutes-wheel flex flex-1 items-center gap-1.5 overflow-x-auto py-1"
                >
                  {WHEEL_MINUTES.map((m) => {
                    const selected = parsedMinutesNum === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick', hapticsEnabled);
                          setMinutesInput(String(m));
                          setErrors((prev) => ({ ...prev, minutes: undefined }));
                        }}
                        className={`minutes-wheel-item fovea-control font-mono-num flex h-9 min-w-[48px] shrink-0 items-center justify-center px-2 text-xs font-medium ${
                          selected ? 'scale-[1.04]' : ''
                        }`}
                        style={{
                          backgroundColor: selected ? 'var(--secondary-soft)' : 'var(--bg-canvas)',
                          color: selected ? 'var(--secondary)' : 'var(--text-muted)',
                          border: selected
                            ? '1.5px solid var(--secondary)'
                            : '1px solid var(--border-subtle)',
                        }}
                      >
                        {m}m
                      </button>
                    );
                  })}
                </div>
              </div>
              {errors.minutes && (
                <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  {errors.minutes}
                </p>
              )}
            </div>
          )}

          {/* Confidence (1–5) Segmented Selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Confidence Level (1–5)
              </span>
              <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--primary)' }}>
                {confidence}/5 · {CONFIDENCE_LABELS[confidence]}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Confidence level">
              {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((level) => {
                const selected = confidence === level;
                const rampColor =
                  level <= 2
                    ? 'var(--tertiary)'
                    : level === 3
                      ? 'var(--secondary)'
                      : 'var(--primary)';
                const rampSoft =
                  level <= 2
                    ? 'var(--tertiary-soft)'
                    : level === 3
                      ? 'var(--secondary-soft)'
                      : 'var(--primary-soft)';
                const onColor =
                  level <= 2
                    ? 'var(--on-tertiary)'
                    : level === 3
                      ? 'var(--on-secondary)'
                      : 'var(--on-primary)';

                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Confidence ${level}: ${CONFIDENCE_LABELS[level]}`}
                    onClick={() => {
                      triggerHaptic('tick', hapticsEnabled);
                      setConfidence(level);
                      if (errors.confidence) setErrors((prev) => ({ ...prev, confidence: undefined }));
                    }}
                    className={`fovea-control fovea-focus-ring flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-center ${
                      selected ? 'scale-[1.03] shadow-sm' : ''
                    }`}
                    style={{
                      backgroundColor: selected ? rampColor : rampSoft,
                      color: selected ? onColor : 'var(--text-primary)',
                      border: `1px solid ${selected ? rampColor : 'var(--border-subtle)'}`,
                    }}
                  >
                    <span className="font-mono-num text-sm font-bold">{level}</span>
                    <span className="max-w-full truncate text-[10px] font-medium opacity-90">
                      {CONFIDENCE_LABELS[level]}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.confidence && (
              <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {errors.confidence}
              </p>
            )}
          </div>
        </form>

        {/* Footer Actions */}
        <div
          className="flex items-center justify-end gap-2.5 px-5 py-3.5"
          style={{ borderTop: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="fovea-control fovea-focus-ring h-11 px-4 text-sm font-medium whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="session-log-form"
            className="fovea-control fovea-focus-ring inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <ThemeIcon icon={IconCheck} size={18} tone="on-primary" />
            {editingSession ? 'Save Changes' : 'Save Session'}
          </button>
        </div>
      </div>
    </div>
  );
}
