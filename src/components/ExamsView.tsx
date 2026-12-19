import React, { useMemo, useState } from 'react';
import {
  IconCalendarEvent,
  IconCheck,
  IconEdit,
  IconPlus,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { ExamItem, SessionModalPrefill, StudySession } from '../types/fovea';
import { getExamPaceList } from '../utils/analytics';
import {
  addDaysLocal,
  formatHoursMinutes,
  formatHoursValueAsHm,
  formatShortDate,
  getTodayLocal,
  isValidCalendarDate,
} from '../utils/dateUtils';
import { ThemeIcon } from './ThemeIcon';

interface ExamsViewProps {
  exams: ExamItem[];
  sessions: StudySession[];
  subjects: string[];
  onSaveExam: (exam: Omit<ExamItem, 'id'> & { id?: string }) => void;
  onDeleteExam: (id: string) => void;
  onOpenLogModal: (prefill?: SessionModalPrefill) => void;
}

export function ExamsView({
  exams,
  sessions,
  subjects,
  onSaveExam,
  onDeleteExam,
  onOpenLogModal,
}: ExamsViewProps) {
  const todayStr = getTodayLocal();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(subjects[0] ?? 'Maths');
  const [examDate, setExamDate] = useState(addDaysLocal(todayStr, 14));
  const [targetHours, setTargetHours] = useState('12');
  const [errors, setErrors] = useState<{ title?: string; examDate?: string; targetHours?: string }>({});

  const examPaces = useMemo(
    () => getExamPaceList(exams, sessions, todayStr),
    [exams, sessions, todayStr]
  );

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setSubject(subjects[0] ?? 'Maths');
    setExamDate(addDaysLocal(todayStr, 14));
    setTargetHours('12');
    setErrors({});
    setFormOpen(true);
  };

  const openEditForm = (exam: ExamItem) => {
    setEditingId(exam.id);
    setTitle(exam.title);
    setSubject(exam.subject);
    setExamDate(exam.examDate);
    setTargetHours(exam.targetHours !== undefined ? String(exam.targetHours) : '');
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErr: typeof errors = {};

    if (!title.trim()) {
      nextErr.title = 'Please enter an exam title.';
    }
    if (!isValidCalendarDate(examDate.trim())) {
      nextErr.examDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
    }
    let parsedTarget: number | undefined;
    if (targetHours.trim() !== '') {
      const num = Number(targetHours.trim());
      if (!Number.isFinite(num) || num <= 0 || num > 1000) {
        nextErr.targetHours = 'Target hours must be a positive number (up to 1000).';
      } else {
        parsedTarget = Number(num.toFixed(2));
      }
    }

    if (Object.keys(nextErr).length > 0) {
      setErrors(nextErr);
      return;
    }

    onSaveExam({
      id: editingId ?? undefined,
      title: title.trim(),
      subject: subject.trim() || subjects[0] || 'Maths',
      examDate: examDate.trim(),
      targetHours: parsedTarget,
    });
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Exam Countdown</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Track upcoming exams, target hours, and daily revision pace automatically synced with Smart Alerts and StudyBot
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="fovea-control fovea-focus-ring inline-flex h-11 items-center justify-center gap-2 px-4 text-sm font-semibold whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
        >
          <ThemeIcon icon={IconPlus} size={18} tone="on-primary" />
          Add Exam
        </button>
      </div>

      {/* Add/Edit Inline Form */}
      {formOpen && (
        <form onSubmit={handleSubmit} noValidate className="fovea-surface space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">
              {editingId ? 'Edit Exam' : 'Schedule Upcoming Exam'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close exam form"
              className="fovea-control flex h-9 w-9 items-center justify-center"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
            >
              <ThemeIcon icon={IconX} size={17} tone="muted" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="exam-title-input" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Exam Title
              </label>
              <input
                id="exam-title-input"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="e.g., Maths Midterm"
                className="fovea-input h-11 w-full px-3 text-sm"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  {errors.title}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="exam-subject-select" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Subject
              </label>
              <select
                id="exam-subject-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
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
              <label htmlFor="exam-date-input" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Exam Date (YYYY-MM-DD)
              </label>
              <input
                id="exam-date-input"
                type="text"
                inputMode="numeric"
                value={examDate}
                onChange={(e) => {
                  setExamDate(e.target.value);
                  setErrors((prev) => ({ ...prev, examDate: undefined }));
                }}
                placeholder="2026-12-26"
                className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
              />
              {errors.examDate && (
                <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  {errors.examDate}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="exam-target-hours" className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Target Hours (optional)
              </label>
              <input
                id="exam-target-hours"
                type="text"
                inputMode="decimal"
                value={targetHours}
                onChange={(e) => {
                  setTargetHours(e.target.value);
                  setErrors((prev) => ({ ...prev, targetHours: undefined }));
                }}
                placeholder="12"
                className="fovea-input font-mono-num h-11 w-full px-3 text-sm"
              />
              {errors.targetHours && (
                <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                  {errors.targetHours}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="fovea-control h-10 px-4 text-xs font-medium"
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
              className="fovea-control inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              <ThemeIcon icon={IconCheck} size={16} tone="on-primary" />
              {editingId ? 'Save Exam' : 'Create Exam'}
            </button>
          </div>
        </form>
      )}

      {/* Exam Cards */}
      {examPaces.length === 0 ? (
        <div className="fovea-surface flex flex-col items-center justify-center p-10 text-center">
          <div
            className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--tertiary-soft)' }}
          >
            <ThemeIcon icon={IconCalendarEvent} size={24} tone="tertiary" duotone />
          </div>
          <h2 className="font-display text-lg font-bold">No exams scheduled yet</h2>
          <p className="mt-1 max-w-sm text-sm" style={{ color: 'var(--text-muted)' }}>
            Add upcoming assessments to calculate daily revision minutes automatically.
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="fovea-control mt-5 inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <ThemeIcon icon={IconPlus} size={17} tone="on-primary" />
            Add First Exam
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {examPaces.map((ep, idx) => {
            const loggedHrs = Number((ep.loggedSubjectMinutes / 60).toFixed(2));
            const pct =
              ep.exam.targetHours && ep.exam.targetHours > 0
                ? Math.min(100, Math.round((loggedHrs / ep.exam.targetHours) * 100))
                : null;
            const countdownLabel =
              ep.daysRemaining > 0
                ? `${ep.daysRemaining} ${ep.daysRemaining === 1 ? 'day' : 'days'} left`
                : ep.daysRemaining === 0
                  ? 'Exam is today'
                  : `${Math.abs(ep.daysRemaining)}d ago`;

            return (
              <article
                key={ep.exam.id}
                className="fovea-surface fovea-kpi-card fovea-list-item flex flex-col justify-between gap-4 p-5"
                style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono-num text-xs font-semibold" style={{ color: 'var(--tertiary)' }}>
                      {ep.exam.subject} · {formatShortDate(ep.exam.examDate)}
                    </p>
                    <h2 className="font-display mt-1 truncate text-lg font-bold">
                      {ep.exam.title}
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className="font-mono-num text-lg font-bold"
                      style={{ color: ep.daysRemaining <= 7 && ep.daysRemaining >= 0 ? 'var(--tertiary)' : 'var(--primary)' }}
                    >
                      {countdownLabel}
                    </p>
                    {ep.dailyMinutesRequired > 0 && (
                      <p className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                        ~{formatHoursMinutes(ep.dailyMinutesRequired)}/day needed
                      </p>
                    )}
                  </div>
                </div>

                {ep.exam.targetHours ? (
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Subject logged: <strong className="font-mono-num">{formatHoursMinutes(ep.loggedSubjectMinutes)}</strong> /{' '}
                        <span className="font-mono-num">{formatHoursValueAsHm(ep.exam.targetHours)}</span>
                      </span>
                      <span className="font-mono-num font-semibold" style={{ color: 'var(--secondary)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div
                      className="mt-2 h-2 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--primary-soft)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct ?? 0}%`,
                          background: 'linear-gradient(90deg, var(--primary), var(--secondary))',
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Logged for {ep.exam.subject}:{' '}
                    <span className="font-mono-num font-semibold">{formatHoursMinutes(ep.loggedSubjectMinutes)}</span>
                  </p>
                )}

                <div
                  className="flex items-center justify-between gap-2 pt-3"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => onOpenLogModal({ subject: ep.exam.subject })}
                    className="fovea-control fovea-focus-ring inline-flex h-10 items-center gap-1.5 px-3.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
                  >
                    <ThemeIcon icon={IconPlus} size={15} tone="primary" />
                    Log {ep.exam.subject}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(ep.exam)}
                      aria-label={`Edit ${ep.exam.title}`}
                      className="fovea-control fovea-focus-ring flex h-10 w-10 items-center justify-center"
                      style={{ backgroundColor: 'var(--bg-canvas)' }}
                    >
                      <ThemeIcon icon={IconEdit} size={16} tone="primary" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExam(ep.exam.id)}
                      aria-label={`Delete ${ep.exam.title}`}
                      className="fovea-control fovea-focus-ring flex h-10 w-10 items-center justify-center"
                      style={{ backgroundColor: 'var(--danger-soft)' }}
                    >
                      <ThemeIcon icon={IconTrash} size={16} tone="danger" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
