import { useMemo, useState } from 'react';
import {
  IconAlertCircle,
  IconEdit,
  IconFilterOff,
  IconHistory,
  IconPlus,
  IconSearch,
  IconTrash,
} from '@tabler/icons-react';
import {
  CONFIDENCE_LABELS,
  ConfidenceLevel,
  DateRangePreset,
  HistoryFilters,
  StudySession,
} from '../types/fovea';
import { filterSessions } from '../utils/analytics';
import {
  formatDurationHm,
  formatShortDate,
  formatTime12h,
  getTodayLocal,
} from '../utils/dateUtils';
import { ThemeIcon } from './ThemeIcon';

interface HistoryViewProps {
  sessions: StudySession[];
  subjects: string[];
  onEditSession: (session: StudySession) => void;
  onDeleteSession: (session: StudySession) => void;
  onOpenLogModal: () => void;
}

const DEFAULT_FILTERS: HistoryFilters = {
  search: '',
  subject: 'all',
  datePreset: 'all',
  fromDate: '',
  toDate: '',
  confidence: 'all',
};

const DATE_PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: 'all', label: 'All Time' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom' },
];

function confidenceColor(level: ConfidenceLevel): string {
  if (level <= 2) return 'var(--tertiary)';
  if (level === 3) return 'var(--secondary)';
  return 'var(--primary)';
}

export function HistoryView({
  sessions,
  subjects,
  onEditSession,
  onDeleteSession,
  onOpenLogModal,
}: HistoryViewProps) {
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_FILTERS);
  const todayStr = getTodayLocal();

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.subject !== 'all' ||
    filters.datePreset !== 'all' ||
    filters.confidence !== 'all';

  const result = useMemo(
    () => filterSessions(sessions, filters, todayStr),
    [sessions, filters, todayStr]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Study History</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Sorted newest first · filter across subjects, topics, confidence, and custom date ranges
          </p>
        </div>
        <p className="font-mono-num text-xs font-semibold" style={{ color: 'var(--primary)' }}>
          Showing {result.sessions.length} {result.sessions.length === 1 ? 'session' : 'sessions'} ·{' '}
          {formatDurationHm(result.totalMinutes)} total
        </p>
      </div>

      {/* Filter & Search Toolbar (F4) */}
      <section aria-label="Filter study history" className="fovea-surface space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Live Search */}
          <div className="relative md:col-span-5">
            <label htmlFor="history-search-input" className="sr-only">
              Search subject or topic
            </label>
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
              <ThemeIcon icon={IconSearch} size={17} tone="muted" />
            </span>
            <input
              id="history-search-input"
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search subject or topic..."
              className="fovea-input h-11 w-full pr-3 pl-9 text-sm"
            />
          </div>

          {/* Subject Dropdown */}
          <div className="md:col-span-4">
            <label htmlFor="history-subject-filter" className="sr-only">
              Filter by subject
            </label>
            <select
              id="history-subject-filter"
              value={filters.subject}
              onChange={(e) => setFilters((f) => ({ ...f, subject: e.target.value }))}
              className="fovea-input h-11 w-full px-3 text-sm"
            >
              <option value="all">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* Confidence Filter */}
          <div className="md:col-span-3">
            <label htmlFor="history-confidence-filter" className="sr-only">
              Filter by confidence
            </label>
            <select
              id="history-confidence-filter"
              value={String(filters.confidence)}
              onChange={(e) => {
                const v = e.target.value;
                setFilters((f) => ({
                  ...f,
                  confidence: v === 'all' ? 'all' : (Number(v) as ConfidenceLevel),
                }));
              }}
              className="fovea-input h-11 w-full px-3 text-sm"
            >
              <option value="all">All Confidence</option>
              {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}/5 · {CONFIDENCE_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Range Presets + Clear Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Date range presets">
            {DATE_PRESETS.map((preset) => {
              const active = filters.datePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, datePreset: preset.id }))}
                  className="fovea-control fovea-focus-ring h-9 px-3 text-xs font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-canvas)',
                    color: active ? 'var(--on-primary)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="fovea-control fovea-focus-ring inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--tertiary-soft)',
                color: 'var(--tertiary)',
              }}
            >
              <ThemeIcon icon={IconFilterOff} size={15} tone="tertiary" />
              Clear Filters
            </button>
          )}
        </div>

        {/* Custom Date Range Pickers */}
        {filters.datePreset === 'custom' && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="history-from-date"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  From (YYYY-MM-DD)
                </label>
                <input
                  id="history-from-date"
                  type="text"
                  inputMode="numeric"
                  placeholder="2026-01-01"
                  value={filters.fromDate}
                  onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
                  className="fovea-input font-mono-num h-10 w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="history-to-date"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  To (YYYY-MM-DD)
                </label>
                <input
                  id="history-to-date"
                  type="text"
                  inputMode="numeric"
                  placeholder={todayStr}
                  value={filters.toDate}
                  onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
                  className="fovea-input font-mono-num h-10 w-full px-3 text-sm"
                />
              </div>
            </div>

            {result.dateRangeError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium"
                style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                <ThemeIcon icon={IconAlertCircle} size={16} tone="danger" />
                {result.dateRangeError}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Results List */}
      {sessions.length === 0 ? (
        <div className="fovea-surface flex flex-col items-center justify-center p-10 text-center">
          <div
            className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--primary-soft)' }}
          >
            <ThemeIcon icon={IconHistory} size={24} tone="primary" duotone />
          </div>
          <h2 className="font-display text-lg font-bold">No sessions recorded yet</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Log your first study block to start building your timeline.
          </p>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="fovea-control mt-5 inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            <ThemeIcon icon={IconPlus} size={18} tone="on-primary" />
            Log Session
          </button>
        </div>
      ) : result.sessions.length === 0 ? (
        <div className="fovea-surface p-8 text-center">
          <p className="font-display text-base font-bold">No sessions match your active filters</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Try widening your date range or clearing the search query.
          </p>
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="fovea-control mt-4 h-10 px-4 text-xs font-semibold"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="fovea-surface overflow-hidden">
          {/* Desktop Table Header */}
          <div
            className="hidden grid-cols-12 items-center gap-4 px-5 py-3 text-xs font-semibold md:grid"
            style={{
              color: 'var(--text-muted)',
              borderBottom: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <div className="col-span-3">Date &amp; Time</div>
            <div className="col-span-4">Subject &amp; Topic</div>
            <div className="col-span-2 text-right">Duration</div>
            <div className="col-span-2">Confidence</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>

          <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {result.sessions.map((session, idx) => {
              const confColor = confidenceColor(session.confidence);
              return (
                <li
                  key={session.id}
                  className="fovea-list-item"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    animationDelay: `${Math.min(idx, 10) * 28}ms`,
                  }}
                >
                  {/* Desktop Row */}
                  <div className="hidden grid-cols-12 items-center gap-4 px-5 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02] md:grid">
                    <div className="col-span-3 min-w-0">
                      <p className="font-mono-num text-sm font-medium">
                        {formatShortDate(session.date)}
                      </p>
                      <p className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                        {formatTime12h(session.startTime)}
                      </p>
                    </div>

                    <div className="col-span-4 min-w-0">
                      <p className="truncate text-sm font-semibold">{session.subject}</p>
                      <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                        {session.topic || 'General revision'}
                      </p>
                    </div>

                    <div className="col-span-2 text-right">
                      <p className="font-mono-num text-sm font-semibold">
                        {formatDurationHm(session.minutes)}
                      </p>
                      <p className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                        {session.minutes} min
                      </p>
                    </div>

                    <div className="col-span-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-sm font-bold" style={{ color: confColor }}>
                          {session.confidence}/5
                        </span>
                        <span className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {CONFIDENCE_LABELS[session.confidence]}
                        </span>
                      </div>
                      <div className="mt-1 flex gap-1" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span
                            key={n}
                            className="h-1.5 flex-1 rounded-full"
                            style={{
                              backgroundColor: n <= session.confidence ? confColor : 'var(--border-subtle)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="col-span-1 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEditSession(session)}
                        aria-label={`Edit ${session.subject} session on ${session.date}`}
                        className="fovea-control fovea-focus-ring flex h-9 w-9 items-center justify-center hover:opacity-80"
                        style={{ backgroundColor: 'var(--bg-canvas)' }}
                      >
                        <ThemeIcon icon={IconEdit} size={16} tone="primary" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(session)}
                        aria-label={`Delete ${session.subject} session on ${session.date}`}
                        className="fovea-control fovea-focus-ring flex h-9 w-9 items-center justify-center hover:opacity-80"
                        style={{ backgroundColor: 'var(--danger-soft)' }}
                      >
                        <ThemeIcon icon={IconTrash} size={16} tone="danger" />
                      </button>
                    </div>
                  </div>

                  {/* Mobile Stacked Card (< 768px) */}
                  <div className="flex flex-col gap-3 p-4 md:hidden">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-display text-base font-bold">
                          {session.subject}
                        </p>
                        <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {session.topic || 'General revision'}
                        </p>
                      </div>
                      <span className="font-mono-num shrink-0 text-sm font-bold" style={{ color: 'var(--primary)' }}>
                        {formatDurationHm(session.minutes)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-mono-num">
                        {formatShortDate(session.date)} · {formatTime12h(session.startTime)}
                      </span>
                      <span className="font-mono-num font-semibold" style={{ color: confColor }}>
                        {session.confidence}/5 · {CONFIDENCE_LABELS[session.confidence]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onEditSession(session)}
                        aria-label={`Edit ${session.subject} session on ${session.date}`}
                        className="fovea-control fovea-focus-ring flex h-11 flex-1 items-center justify-center gap-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <ThemeIcon icon={IconEdit} size={16} tone="primary" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(session)}
                        aria-label={`Delete ${session.subject} session on ${session.date}`}
                        className="fovea-control fovea-focus-ring flex h-11 flex-1 items-center justify-center gap-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--danger-soft)',
                          color: 'var(--danger)',
                        }}
                      >
                        <ThemeIcon icon={IconTrash} size={16} tone="danger" />
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
