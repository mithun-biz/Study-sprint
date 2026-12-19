import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBellRinging,
  IconCheck,
  IconClock,
  IconClockPlay,
  IconFlame,
  IconFlameFilled,
  IconPencil,
  IconPlayerPlay,
  IconPlus,
  IconQuote,
  IconRefresh,
  IconTargetArrow,
  IconTrendingUp,
} from '@tabler/icons-react';
import {
  ChartRange,
  ExamItem,
  SessionModalPrefill,
  SmartAlert,
  StudySession,
  TrendRange,
  UserSettings,
} from '../types/fovea';
import {
  getActivityTrendData,
  getRollingWindowMinutes,
  getStudyStreak,
  getSubjectChartData,
  getWeakestSubject,
} from '../utils/analytics';
import {
  formatHoursMinutes,
  formatHoursValueAsHm,
  formatShortDate,
  getTimeOfDayGreeting,
  getTodayLocal,
} from '../utils/dateUtils';
import { playSoundEffect } from '../utils/audio';
import { STUDY_QUOTES } from '../utils/quotes';
import { ThemeIcon } from './ThemeIcon';

interface DashboardViewProps {
  sessions: StudySession[];
  exams: ExamItem[];
  checkInDates: string[];
  settings: UserSettings;
  alerts: SmartAlert[];
  onOpenLogModal: (prefill?: SessionModalPrefill) => void;
  onUpdateWeeklyGoal: (hours: number) => void;
  onLoadSampleData: () => void;
  onNavigateFocus: () => void;
}

const CHART_RANGE_TABS: Array<{ id: ChartRange; label: string }> = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'year', label: 'Full Year' },
  { id: 'all', label: 'All Time' },
];

const TREND_RANGE_TABS: Array<{ id: TrendRange; label: string }> = [
  { id: '7d', label: '7-Day' },
  { id: '30d', label: '30-Day' },
  { id: '12m', label: '12-Month' },
];

const BAR_COLORS = ['var(--primary)', 'var(--secondary)', 'var(--tertiary)'];

export function DashboardView({
  sessions,
  checkInDates,
  settings,
  alerts,
  onOpenLogModal,
  onUpdateWeeklyGoal,
  onLoadSampleData,
  onNavigateFocus,
}: DashboardViewProps) {
  const todayStr = getTodayLocal();
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [subjectRange, setSubjectRange] = useState<ChartRange>('7d');
  const [trendRange, setTrendRange] = useState<TrendRange>('7d');
  const [showAllAlerts, setShowAllAlerts] = useState(false);

  // Order alerts so the highest-signal alerts (first neglected subject + weekly target gap + streak/others) appear in the top 4
  const orderedAlerts = useMemo(() => {
    const neglected = alerts.filter((a) => a.kind === 'neglected');
    const weekly = alerts.filter((a) => a.kind === 'weekly_gap' || a.kind === 'weekly_met');
    const streakAlert = alerts.filter((a) => a.kind === 'streak_guardian');
    const restNeglected = neglected.slice(1);
    const examsAlerts = alerts.filter((a) => a.kind === 'exam_pace');
    return [...neglected.slice(0, 1), ...weekly, ...streakAlert, ...restNeglected, ...examsAlerts];
  }, [alerts]);
  const visibleAlerts = showAllAlerts ? orderedAlerts : orderedAlerts.slice(0, 4);

  // Inline Weekly Goal editor state
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(settings.weeklyGoalHours));
  const [goalError, setGoalError] = useState<string | null>(null);

  const weekMinutes = useMemo(
    () => getRollingWindowMinutes(sessions, 7, todayStr),
    [sessions, todayStr]
  );
  const goalHours = settings.weeklyGoalHours;
  const goalMinutes = Math.round(goalHours * 60);
  const goalPct = goalMinutes > 0 ? Math.min(100, Math.round((weekMinutes / goalMinutes) * 100)) : 0;
  const remainingMinutes = Math.max(0, goalMinutes - weekMinutes);

  const weakest = useMemo(() => getWeakestSubject(sessions), [sessions]);
  const streak = useMemo(
    () => getStudyStreak(sessions, todayStr, checkInDates),
    [sessions, todayStr, checkInDates]
  );

  const subjectChartData = useMemo(
    () => getSubjectChartData(sessions, subjectRange, todayStr),
    [sessions, subjectRange, todayStr]
  );
  const trendChartData = useMemo(
    () => getActivityTrendData(sessions, trendRange, todayStr),
    [sessions, trendRange, todayStr]
  );

  const greeting = getTimeOfDayGreeting();
  const cleanName = settings.displayName.trim();
  const greetingLine = cleanName ? `${greeting}, ${cleanName}` : greeting;
  const quote = STUDY_QUOTES[quoteIdx % STUDY_QUOTES.length];

  const handleSaveGoal = () => {
    const trimmed = goalDraft.trim();
    const num = Number(trimmed);
    if (!trimmed || !Number.isFinite(num) || num < 0.5 || num > 168) {
      setGoalError('Enter a weekly goal between 0.5 and 168 hours.');
      return;
    }
    onUpdateWeeklyGoal(Number(num.toFixed(2)));
    setEditingGoal(false);
    setGoalError(null);
  };

  // Clean Empty State when 0 sessions exist
  if (sessions.length === 0) {
    return (
      <div className="mx-auto flex min-h-[72vh] max-w-2xl flex-col items-center justify-center py-8 text-center">
        <div className="fovea-surface w-full p-8 sm:p-10">
          <div
            className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--primary-soft)' }}
          >
            <ThemeIcon icon={IconTargetArrow} size={28} tone="primary" duotone />
          </div>
          <p className="font-mono-num text-xs font-semibold tracking-wider" style={{ color: 'var(--secondary)' }}>
            STUDY SPRINT
          </p>
          <h1 className="font-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Build calm, measurable study momentum
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Track every study block offline with strict local-calendar analytics, weekly goal pacing, smart revision alerts, and a distraction-free flip clock.
          </p>

          {/* Daily Login Streak Flame Lit Indicator */}
          <div
            className="mx-auto mt-5 inline-flex items-center gap-2 rounded-xl px-3.5 py-2"
            style={{
              backgroundColor: 'rgba(249, 115, 22, 0.11)',
              border: '1px solid rgba(249, 115, 22, 0.28)',
            }}
          >
            <IconFlameFilled
              size={20}
              aria-hidden="true"
              className="streak-flame-lit streak-flame-today shrink-0"
            />
            <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {streak.currentStreak}-day streak lit today
            </span>
          </div>

          <div className="mt-6 flex flex-col items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenLogModal()}
              className="fovea-control fovea-focus-ring inline-flex h-12 items-center gap-2 px-6 text-sm font-semibold whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
            >
              <ThemeIcon icon={IconPlus} size={18} tone="on-primary" />
              Log First Session
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="fovea-focus-ring mt-1 text-xs font-medium underline-offset-4 hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              Load sample data
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Personalized Header & Optional Daily Motivation */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono-num text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            {formatShortDate(todayStr)} · Rolling 7-Day Study Overview
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {greetingLine}
          </h1>
        </div>

        {settings.showQuotes && (
          <div
            data-testid="daily-quote-box"
            className="fovea-surface flex h-[92px] w-full shrink-0 items-center gap-3 overflow-hidden px-4 py-2.5 sm:h-[78px] lg:w-[540px]"
          >
            <ThemeIcon icon={IconQuote} size={18} tone="tertiary" duotone className="shrink-0" />
            <div className="min-w-0 flex-1 text-left">
              <p
                key={quoteIdx}
                className="fovea-quote-swap line-clamp-3 text-xs leading-snug sm:text-[13px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                “{quote.text}”{' '}
                <span className="whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  — {quote.author}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (settings.soundEnabled && settings.uiSoundsEnabled) playSoundEffect('tap');
                setQuoteIdx((i) => (i + 1) % STUDY_QUOTES.length);
              }}
              aria-label="Show next motivational quote"
              className="fovea-control fovea-focus-ring group flex h-9 w-9 shrink-0 items-center justify-center hover:opacity-85"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
            >
              <span className="inline-flex transition-transform duration-300 group-hover:rotate-90">
                <ThemeIcon icon={IconRefresh} size={16} tone="muted" />
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Primary Quick Actions: Log Session & Focus Mode */}
      <section aria-label="Quick study actions" className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onOpenLogModal()}
          className="fovea-surface fovea-card-interactive fovea-focus-ring group flex min-h-[108px] flex-col items-start justify-between gap-3 px-4 py-4 text-left sm:min-h-[84px] sm:flex-row sm:items-center sm:px-6 sm:py-3.5"
          style={{
            borderColor: 'color-mix(in srgb, var(--primary) 34%, var(--border-subtle))',
          }}
        >
          <div className="flex w-full min-w-0 flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
            <div className="flex w-full items-center justify-between sm:w-auto">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105 sm:h-12 sm:w-12"
                style={{ backgroundColor: 'var(--primary-soft)' }}
              >
                <ThemeIcon icon={IconPlus} size={22} tone="primary" />
              </div>
              <span className="sm:hidden">
                <ThemeIcon icon={IconArrowRight} size={18} tone="primary" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-display text-[15px] font-bold tracking-tight sm:text-lg">
                Log Session
              </p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="sm:hidden">Add study block</span>
                <span className="hidden sm:inline">Record subject, minutes &amp; confidence</span>
              </p>
            </div>
          </div>
          <span className="hidden shrink-0 transition-transform group-hover:translate-x-1 sm:inline-flex">
            <ThemeIcon icon={IconArrowRight} size={20} tone="primary" />
          </span>
        </button>

        <button
          type="button"
          onClick={onNavigateFocus}
          className="fovea-surface fovea-card-interactive fovea-focus-ring group flex min-h-[108px] flex-col items-start justify-between gap-3 px-4 py-4 text-left sm:min-h-[84px] sm:flex-row sm:items-center sm:px-6 sm:py-3.5"
          style={{
            borderColor: 'color-mix(in srgb, var(--secondary) 34%, var(--border-subtle))',
          }}
        >
          <div className="flex w-full min-w-0 flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
            <div className="flex w-full items-center justify-between sm:w-auto">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105 sm:h-12 sm:w-12"
                style={{ backgroundColor: 'var(--secondary-soft)' }}
              >
                <ThemeIcon icon={IconClockPlay} size={22} tone="secondary" duotone />
              </div>
              <span className="sm:hidden">
                <ThemeIcon icon={IconArrowRight} size={18} tone="secondary" />
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-display text-[15px] font-bold tracking-tight sm:text-lg">
                Focus Mode
              </p>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span className="sm:hidden">Start flip clock</span>
                <span className="hidden sm:inline">Launch flip clock &amp; strict focus guard</span>
              </p>
            </div>
          </div>
          <span className="hidden shrink-0 transition-transform group-hover:translate-x-1 sm:inline-flex">
            <ThemeIcon icon={IconArrowRight} size={20} tone="secondary" />
          </span>
        </button>
      </section>

      {/* 4 KPI Summary Cards */}
      <section aria-label="Key study metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Total Hours Studied (Last 7 Days) */}
        <article className="fovea-surface fovea-kpi-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Studied (Last 7 Days)
            </span>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--primary-soft)' }}
            >
              <ThemeIcon icon={IconClock} size={19} tone="primary" duotone />
            </div>
          </div>
          <div className="mt-4">
            <p className="font-mono-num text-2xl font-bold tracking-tight">
              {formatHoursMinutes(weekMinutes)}{' '}
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                hrs:min
              </span>
            </p>
            <p className="font-mono-num mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {weekMinutes} min logged this week
            </p>
          </div>
        </article>

        {/* KPI 2: Weekly Goal Progress Bar + Inline Edit Goal */}
        <article className="fovea-surface fovea-kpi-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Weekly Goal Progress
            </span>
            <button
              type="button"
              onClick={() => {
                setGoalDraft(String(settings.weeklyGoalHours));
                setGoalError(null);
                setEditingGoal((v) => !v);
              }}
              aria-label="Edit weekly goal hours"
              className="fovea-focus-ring inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              <ThemeIcon icon={IconPencil} size={14} tone="primary" />
              Edit Goal
            </button>
          </div>

          {editingGoal ? (
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Weekly goal hours"
                  value={goalDraft}
                  onChange={(e) => {
                    setGoalDraft(e.target.value);
                    setGoalError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveGoal();
                  }}
                  className="fovea-input font-mono-num h-9 w-24 px-2.5 text-sm font-semibold"
                />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  hrs/week
                </span>
                <button
                  type="button"
                  onClick={handleSaveGoal}
                  aria-label="Save weekly goal"
                  className="fovea-control ml-auto flex h-9 items-center gap-1 px-3 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }}
                >
                  <ThemeIcon icon={IconCheck} size={14} tone="on-primary" />
                  Save
                </button>
              </div>
              {goalError && (
                <p role="alert" className="text-[11px] font-medium" style={{ color: 'var(--danger)' }}>
                  {goalError}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono-num text-lg font-bold tracking-tight">
                  {formatHoursMinutes(weekMinutes)} / {formatHoursValueAsHm(goalHours)}
                </p>
                <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--secondary)' }}>
                  {goalPct}%
                </span>
              </div>
              <div
                className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--primary-soft)' }}
                role="progressbar"
                aria-valuenow={goalPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Weekly study goal progress"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${goalPct}%`,
                    background: 'linear-gradient(90deg, var(--primary), var(--secondary))',
                  }}
                />
              </div>
              <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                {remainingMinutes > 0
                  ? `${formatHoursMinutes(remainingMinutes)} remaining this week`
                  : 'Goal met!'}
              </p>
            </div>
          )}
        </article>

        {/* KPI 3: Weakest Subject */}
        <article className="fovea-surface fovea-kpi-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Weakest Subject
            </span>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--tertiary-soft)' }}
            >
              <ThemeIcon icon={IconAlertTriangle} size={19} tone="tertiary" duotone />
            </div>
          </div>
          {weakest ? (
            <div className="mt-4">
              <p className="font-display truncate text-xl font-bold tracking-tight">
                {weakest.subject}
              </p>
              <p className="font-mono-num mt-1 truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                Lowest: {weakest.lowestConfidence}/5
                {weakest.weakestTopic ? ` · ${weakest.weakestTopic}` : ` · Avg ${weakest.avgConfidence}/5`}
              </p>
            </div>
          ) : (
            <p className="mt-4 text-sm" style={{ color: 'var(--text-muted)' }}>
              No sessions yet
            </p>
          )}
        </article>

        {/* KPI 4: Study Streak + 7-Day Fire Icons Strip */}
        <article className="fovea-surface fovea-kpi-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Study Streak
              </span>
              {streak.litToday && (
                <span
                  className="font-mono-num text-[10px] font-bold"
                  style={{ color: '#EA580C' }}
                >
                  · Lit today
                </span>
              )}
            </div>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
              style={{
                backgroundColor: streak.litToday
                  ? 'rgba(249, 115, 22, 0.14)'
                  : 'var(--secondary-soft)',
                border: streak.litToday ? '1px solid rgba(249, 115, 22, 0.3)' : 'none',
              }}
              title={streak.litToday ? 'Daily flame lit!' : 'Open app or log a session to light today’s flame'}
            >
              {streak.litToday ? (
                <IconFlameFilled
                  size={20}
                  aria-hidden="true"
                  className="streak-flame-lit streak-flame-today"
                />
              ) : (
                <ThemeIcon icon={IconFlame} size={19} tone="muted" />
              )}
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline justify-between">
              <p className="font-mono-num text-2xl font-bold tracking-tight">
                {streak.currentStreak} {streak.currentStreak === 1 ? 'day' : 'days'}
              </p>
              <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                Best: {streak.bestStreak}d
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-7 gap-1" aria-label="Last 7 days streak flames">
              {streak.last7Days.map((day) => {
                const statusTitle = day.studied
                  ? `${day.date}: ${day.minutes} min studied${day.checkedIn ? ' · checked in' : ''}`
                  : day.checkedIn
                    ? `${day.date}: Checked in today (flame lit)`
                    : `${day.date}: No activity`;
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1"
                    title={statusTitle}
                  >
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform duration-150 hover:scale-110"
                      style={{
                        backgroundColor: day.lit
                          ? 'rgba(249, 115, 22, 0.13)'
                          : 'transparent',
                        border: day.isToday && day.lit
                          ? '1px solid rgba(249, 115, 22, 0.45)'
                          : day.isToday
                            ? '1px dashed var(--border-strong)'
                            : '1px solid transparent',
                      }}
                    >
                      {day.lit ? (
                        <IconFlameFilled
                          size={18}
                          aria-hidden="true"
                          className={
                            day.isToday
                              ? 'streak-flame-lit streak-flame-today'
                              : 'streak-flame-lit'
                          }
                        />
                      ) : (
                        <IconFlame
                          size={17}
                          stroke={1.6}
                          aria-hidden="true"
                          style={{ color: 'var(--text-muted)', opacity: 0.38 }}
                        />
                      )}
                    </div>
                    <span
                      className="font-mono-num text-[10px]"
                      style={{
                        color: day.isToday
                          ? '#EA580C'
                          : day.lit
                            ? 'var(--text-secondary)'
                            : 'var(--text-muted)',
                        fontWeight: day.isToday ? 700 : 500,
                      }}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </article>
      </section>

      {/* F6 Dynamic Date-Aware Smart Alerts */}
      {orderedAlerts.length > 0 && (
        <section aria-label="Smart revision alerts" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ThemeIcon icon={IconBellRinging} size={18} tone="tertiary" duotone />
              <h2 className="font-display text-base font-bold tracking-tight">Smart Alerts</h2>
              <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                · {orderedAlerts.length} active
              </span>
            </div>
            {orderedAlerts.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllAlerts((v) => !v)}
                className="fovea-focus-ring text-xs font-semibold hover:underline"
                style={{ color: 'var(--primary)' }}
              >
                {showAllAlerts ? 'Show fewer' : `Show all (${orderedAlerts.length})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleAlerts.map((alert) => {
              const tone = alert.severity;
              const softBg =
                tone === 'primary'
                  ? 'var(--primary-soft)'
                  : tone === 'secondary'
                    ? 'var(--secondary-soft)'
                    : 'var(--tertiary-soft)';
              const solidColor =
                tone === 'primary'
                  ? 'var(--primary)'
                  : tone === 'secondary'
                    ? 'var(--secondary)'
                    : 'var(--tertiary)';

              return (
                <div
                  key={alert.id}
                  className="fovea-surface fovea-kpi-card flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: softBg }}
                    >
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
                        tone={tone}
                        duotone
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold" style={{ color: solidColor }}>
                        {alert.title}
                      </p>
                      <p className="mt-0.5 text-[13px] font-medium leading-snug">
                        {alert.message}
                      </p>
                      {alert.playfulNote && (
                        <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                          {alert.playfulNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {alert.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        if (alert.actionType === 'log_subject' && alert.subject) {
                          onOpenLogModal({ subject: alert.subject });
                        } else if (alert.actionType === 'start_focus') {
                          onNavigateFocus();
                        }
                      }}
                      className="fovea-control fovea-focus-ring group inline-flex h-9 shrink-0 items-center justify-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap"
                      style={{
                        backgroundColor: softBg,
                        color: solidColor,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <span className="inline-flex transition-transform duration-150 group-hover:translate-x-0.5">
                        {alert.actionType === 'start_focus' ? (
                          <ThemeIcon icon={IconPlayerPlay} size={14} tone={tone} />
                        ) : (
                          <ThemeIcon icon={IconArrowRight} size={14} tone={tone} />
                        )}
                      </span>
                      {alert.actionLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Interactive Theme-Aware Charts */}
      <section aria-label="Study analytics charts" className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Chart 1: Study Time per Subject */}
        <div className="fovea-surface flex flex-col p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold tracking-tight">
                Study Time per Subject
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Hover any bar for hours, minutes, and average confidence
              </p>
            </div>
            <div
              className="flex flex-wrap items-center gap-1 p-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderRadius: 'var(--radius-control)',
                border: '1px solid var(--border-subtle)',
              }}
              role="tablist"
              aria-label="Subject chart date range"
            >
              {CHART_RANGE_TABS.map((tab) => {
                const active = subjectRange === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSubjectRange(tab.id)}
                    className="fovea-control px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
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
          </div>

          <div className="h-[270px] w-full">
            {subjectChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
                No study sessions logged in this time window.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis
                    dataKey="subject"
                    tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                    axisLine={{ stroke: 'var(--border-subtle)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => formatHoursMinutes(val)}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--primary-soft)', opacity: 0.45 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as {
                        subject: string;
                        minutes: number;
                        sessions: number;
                        avgConfidence: number;
                      };
                      return (
                        <div className="fovea-elevated px-3.5 py-2.5 text-xs">
                          <p className="font-display font-bold">{d.subject}</p>
                          <p className="font-mono-num mt-1" style={{ color: 'var(--primary)' }}>
                            {formatHoursMinutes(d.minutes)} · {d.minutes} min
                          </p>
                          <p className="font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {d.sessions} {d.sessions === 1 ? 'session' : 'sessions'} · Avg {d.avgConfidence}/5
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="minutes" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {subjectChartData.map((entry, idx) => (
                      <Cell key={entry.subject} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Activity Trend Chart */}
        <div className="fovea-surface flex flex-col p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <ThemeIcon icon={IconTrendingUp} size={19} tone="secondary" duotone />
              <div>
                <h2 className="font-display text-base font-bold tracking-tight">Activity Trend</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {trendRange === '7d'
                    ? 'Daily focus minutes over the last 7 days'
                    : trendRange === '30d'
                      ? 'Daily study rhythm across the past 30 days'
                      : '12-month full-year study overview (hours)'}
                </p>
              </div>
            </div>
            <div
              className="flex items-center gap-1 p-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderRadius: 'var(--radius-control)',
                border: '1px solid var(--border-subtle)',
              }}
              role="tablist"
              aria-label="Activity trend range"
            >
              {TREND_RANGE_TABS.map((tab) => {
                const active = trendRange === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTrendRange(tab.id)}
                    className="fovea-control px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--secondary)' : 'transparent',
                      color: active ? 'var(--on-secondary)' : 'var(--text-secondary)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {trendRange === '12m' ? (
                <AreaChart data={trendChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <defs>
                    <linearGradient id="foveaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--secondary)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--secondary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border-subtle)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => formatHoursMinutes(val)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as {
                        fullLabel: string;
                        minutes: number;
                        sessions: number;
                      };
                      return (
                        <div className="fovea-elevated px-3.5 py-2.5 text-xs">
                          <p className="font-display font-bold">{d.fullLabel}</p>
                          <p className="font-mono-num mt-1" style={{ color: 'var(--secondary)' }}>
                            {formatHoursMinutes(d.minutes)} · {d.minutes} min
                          </p>
                          <p className="font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {d.sessions} {d.sessions === 1 ? 'session' : 'sessions'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="minutes"
                    stroke="var(--secondary)"
                    strokeWidth={2.5}
                    fill="url(#foveaAreaGrad)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={trendChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    interval={trendRange === '30d' ? 4 : 0}
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border-subtle)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => formatHoursMinutes(val)}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--secondary-soft)', opacity: 0.45 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as {
                        fullLabel: string;
                        minutes: number;
                        sessions: number;
                      };
                      return (
                        <div className="fovea-elevated px-3.5 py-2.5 text-xs">
                          <p className="font-display font-bold">{d.fullLabel}</p>
                          <p className="font-mono-num mt-1" style={{ color: 'var(--secondary)' }}>
                            {formatHoursMinutes(d.minutes)} · {d.minutes} min
                          </p>
                          <p className="font-mono-num mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {d.sessions} {d.sessions === 1 ? 'session' : 'sessions'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="minutes"
                    fill="var(--secondary)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={trendRange === '7d' ? 38 : 14}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
