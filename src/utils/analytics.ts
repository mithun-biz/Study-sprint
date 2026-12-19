import {
  ChartRange,
  ConfidenceLevel,
  DEFAULT_SUBJECTS,
  ExamItem,
  HistoryFilters,
  SmartAlert,
  StudySession,
  TrendRange,
  UserSettings,
} from '../types/fovea';
import {
  addDaysLocal,
  daysBetween,
  formatDayMonth,
  formatHoursMinutes,
  formatHoursValueAsHm,
  formatWeekdayShort,
  getMonthShortLabel,
  getTodayLocal,
  isValidCalendarDate,
  isWithinLastNDays,
  parseDateParts,
} from './dateUtils';

export function getAllSubjects(sessions: StudySession[], customSubjects: string[]): string[] {
  const map = new Map<string, string>();
  for (const s of DEFAULT_SUBJECTS) {
    map.set(s.toLowerCase(), s);
  }
  for (const s of customSubjects) {
    const t = s.trim();
    if (t && !map.has(t.toLowerCase())) map.set(t.toLowerCase(), t);
  }
  for (const s of sessions) {
    const t = s.subject.trim();
    if (t && !map.has(t.toLowerCase())) map.set(t.toLowerCase(), t);
  }
  return Array.from(map.values());
}

/**
 * Deterministic newest-first sorting:
 * date DESC -> startTime DESC -> createdAt DESC
 */
export function sortSessionsNewestFirst(sessions: StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.startTime !== b.startTime) return b.startTime.localeCompare(a.startTime);
    return b.createdAt - a.createdAt;
  });
}

export interface FilteredHistoryResult {
  sessions: StudySession[];
  totalMinutes: number;
  dateRangeError?: string;
}

export function filterSessions(
  sessions: StudySession[],
  filters: HistoryFilters,
  todayStr: string = getTodayLocal()
): FilteredHistoryResult {
  let dateRangeError: string | undefined;

  if (filters.datePreset === 'custom') {
    const hasFrom = filters.fromDate.trim().length > 0;
    const hasTo = filters.toDate.trim().length > 0;
    const fromValid = !hasFrom || isValidCalendarDate(filters.fromDate);
    const toValid = !hasTo || isValidCalendarDate(filters.toDate);

    if (!fromValid || !toValid) {
      dateRangeError = 'Enter valid YYYY-MM-DD dates for custom range.';
    } else if (hasFrom && hasTo && daysBetween(filters.fromDate, filters.toDate) < 0) {
      dateRangeError = 'Start date must be on or before end date';
    }
  }

  const todayParts = parseDateParts(todayStr);
  const currentYearPrefix = todayParts ? `${todayParts.year}-` : '';
  const query = filters.search.trim().toLowerCase();

  const sorted = sortSessionsNewestFirst(sessions);
  const matched = sorted.filter((session) => {
    if (query) {
      const haySubject = session.subject.toLowerCase();
      const hayTopic = (session.topic ?? '').toLowerCase();
      if (!haySubject.includes(query) && !hayTopic.includes(query)) return false;
    }

    if (filters.subject !== 'all' && session.subject !== filters.subject) {
      return false;
    }

    if (filters.confidence !== 'all' && session.confidence !== filters.confidence) {
      return false;
    }

    if (filters.datePreset === '7d') {
      if (!isWithinLastNDays(session.date, 7, todayStr)) return false;
    } else if (filters.datePreset === '30d') {
      if (!isWithinLastNDays(session.date, 30, todayStr)) return false;
    } else if (filters.datePreset === 'year') {
      if (!session.date.startsWith(currentYearPrefix)) return false;
    } else if (filters.datePreset === 'custom' && !dateRangeError) {
      if (filters.fromDate.trim() && daysBetween(filters.fromDate, session.date) < 0) {
        return false;
      }
      if (filters.toDate.trim() && daysBetween(session.date, filters.toDate) < 0) {
        return false;
      }
    }

    return true;
  });

  const totalMinutes = matched.reduce((sum, s) => sum + s.minutes, 0);
  return { sessions: matched, totalMinutes, dateRangeError };
}

export function getRollingWindowMinutes(
  sessions: StudySession[],
  days: number,
  todayStr: string = getTodayLocal()
): number {
  return sessions.reduce(
    (sum, s) => (isWithinLastNDays(s.date, days, todayStr) ? sum + s.minutes : sum),
    0
  );
}

export function getCurrentYearMinutes(
  sessions: StudySession[],
  todayStr: string = getTodayLocal()
): number {
  const parts = parseDateParts(todayStr);
  if (!parts) return 0;
  const prefix = `${parts.year}-`;
  return sessions.reduce((sum, s) => (s.date.startsWith(prefix) ? sum + s.minutes : sum), 0);
}

export interface WeakestSubjectInfo {
  subject: string;
  lowestConfidence: ConfidenceLevel;
  avgConfidence: number;
  weakestTopic?: string;
  sessionCount: number;
  lastStudiedDate: string;
}

/**
 * Weakest Subject is strictly determined by the lowest recorded confidence across saved sessions,
 * tie-broken by lowest average confidence, then most recently studied.
 */
export function getWeakestSubject(sessions: StudySession[]): WeakestSubjectInfo | null {
  if (sessions.length === 0) return null;

  interface Bucket {
    subject: string;
    lowestConfidence: ConfidenceLevel;
    weakestSession: StudySession;
    confidenceSum: number;
    count: number;
    latestSession: StudySession;
  }

  const compareRecency = (a: StudySession, b: StudySession): number => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
    return a.createdAt - b.createdAt;
  };

  const buckets = new Map<string, Bucket>();

  for (const s of sessions) {
    const existing = buckets.get(s.subject);
    if (!existing) {
      buckets.set(s.subject, {
        subject: s.subject,
        lowestConfidence: s.confidence,
        weakestSession: s,
        confidenceSum: s.confidence,
        count: 1,
        latestSession: s,
      });
    } else {
      existing.confidenceSum += s.confidence;
      existing.count += 1;
      if (compareRecency(s, existing.latestSession) > 0) {
        existing.latestSession = s;
      }
      if (
        s.confidence < existing.lowestConfidence ||
        (s.confidence === existing.lowestConfidence && compareRecency(s, existing.weakestSession) > 0)
      ) {
        existing.lowestConfidence = s.confidence;
        existing.weakestSession = s;
      }
    }
  }

  const ranked = Array.from(buckets.values()).sort((a, b) => {
    if (a.lowestConfidence !== b.lowestConfidence) {
      return a.lowestConfidence - b.lowestConfidence;
    }
    const avgA = a.confidenceSum / a.count;
    const avgB = b.confidenceSum / b.count;
    if (Math.abs(avgA - avgB) > 1e-9) {
      return avgA - avgB;
    }
    return compareRecency(b.latestSession, a.latestSession);
  });

  const top = ranked[0];
  return {
    subject: top.subject,
    lowestConfidence: top.lowestConfidence,
    avgConfidence: Number((top.confidenceSum / top.count).toFixed(2)),
    weakestTopic: top.weakestSession.topic,
    sessionCount: top.count,
    lastStudiedDate: top.latestSession.date,
  };
}

export interface StrongestSubjectInfo {
  subject: string;
  avgConfidence: number;
  totalMinutes: number;
  sessionCount: number;
}

export function getStrongestSubject(sessions: StudySession[]): StrongestSubjectInfo | null {
  if (sessions.length === 0) return null;
  const map = new Map<string, { sumConf: number; count: number; minutes: number }>();
  for (const s of sessions) {
    const cur = map.get(s.subject) ?? { sumConf: 0, count: 0, minutes: 0 };
    cur.sumConf += s.confidence;
    cur.count += 1;
    cur.minutes += s.minutes;
    map.set(s.subject, cur);
  }
  const ranked = Array.from(map.entries())
    .map(([subject, stat]) => ({
      subject,
      avgConfidence: Number((stat.sumConf / stat.count).toFixed(2)),
      totalMinutes: stat.minutes,
      sessionCount: stat.count,
    }))
    .sort((a, b) => {
      if (Math.abs(b.avgConfidence - a.avgConfidence) > 1e-9) {
        return b.avgConfidence - a.avgConfidence;
      }
      return b.totalMinutes - a.totalMinutes;
    });
  return ranked[0] ?? null;
}

export interface StreakDay {
  date: string;
  label: string;
  minutes: number;
  studied: boolean;
  checkedIn: boolean;
  lit: boolean;
  isToday: boolean;
}

export interface StudyStreakInfo {
  currentStreak: number;
  bestStreak: number;
  studiedToday: boolean;
  checkedInToday: boolean;
  litToday: boolean;
  todayMinutes: number;
  last7Days: StreakDay[];
}

export function getStudyStreak(
  sessions: StudySession[],
  todayStr: string = getTodayLocal(),
  checkInDates: string[] = []
): StudyStreakInfo {
  const minutesByDate = new Map<string, number>();
  for (const s of sessions) {
    minutesByDate.set(s.date, (minutesByDate.get(s.date) ?? 0) + s.minutes);
  }

  const checkInSet = new Set<string>(checkInDates);
  const activeDateSet = new Set<string>([...minutesByDate.keys(), ...checkInSet]);

  const todayMinutes = minutesByDate.get(todayStr) ?? 0;
  const studiedToday = todayMinutes > 0;
  const checkedInToday = checkInSet.has(todayStr);
  const litToday = studiedToday || checkedInToday;

  // Build 7-day activity strip (oldest to today)
  const last7Days: StreakDay[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = addDaysLocal(todayStr, -offset);
    const mins = minutesByDate.get(d) ?? 0;
    const studied = mins > 0;
    const checkedIn = checkInSet.has(d);
    last7Days.push({
      date: d,
      label: formatWeekdayShort(d).slice(0, 1),
      minutes: mins,
      studied,
      checkedIn,
      lit: studied || checkedIn,
      isToday: offset === 0,
    });
  }

  // Current streak: consecutive active days ending today (or ending yesterday if not yet active today)
  let currentStreak = 0;
  const startOffset = litToday ? 0 : 1;
  if (activeDateSet.has(addDaysLocal(todayStr, -startOffset))) {
    let offset = startOffset;
    while (activeDateSet.has(addDaysLocal(todayStr, -offset))) {
      currentStreak += 1;
      offset += 1;
    }
  }

  // Best streak across all unique active dates
  const uniqueDates = Array.from(activeDateSet).sort();
  let bestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;
  for (const d of uniqueDates) {
    if (prevDate && daysBetween(prevDate, d) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDate = d;
  }

  return {
    currentStreak,
    bestStreak,
    studiedToday,
    checkedInToday,
    litToday,
    todayMinutes,
    last7Days,
  };
}

export interface SubjectBarDatum {
  subject: string;
  minutes: number;
  hours: number;
  sessions: number;
  avgConfidence: number;
}

export function getSubjectChartData(
  sessions: StudySession[],
  range: ChartRange,
  todayStr: string = getTodayLocal()
): SubjectBarDatum[] {
  const todayParts = parseDateParts(todayStr);
  const yearPrefix = todayParts ? `${todayParts.year}-` : '';

  const filtered = sessions.filter((s) => {
    if (range === '7d') return isWithinLastNDays(s.date, 7, todayStr);
    if (range === '30d') return isWithinLastNDays(s.date, 30, todayStr);
    if (range === 'year') return s.date.startsWith(yearPrefix);
    return true;
  });

  const map = new Map<string, { minutes: number; sessions: number; confSum: number }>();
  for (const s of filtered) {
    const cur = map.get(s.subject) ?? { minutes: 0, sessions: 0, confSum: 0 };
    cur.minutes += s.minutes;
    cur.sessions += 1;
    cur.confSum += s.confidence;
    map.set(s.subject, cur);
  }

  return Array.from(map.entries())
    .map(([subject, stat]) => ({
      subject,
      minutes: stat.minutes,
      hours: Number((stat.minutes / 60).toFixed(2)),
      sessions: stat.sessions,
      avgConfidence: Number((stat.confSum / stat.sessions).toFixed(2)),
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export interface ActivityTrendDatum {
  key: string;
  label: string;
  fullLabel: string;
  minutes: number;
  hours: number;
  sessions: number;
}

export function getActivityTrendData(
  sessions: StudySession[],
  range: TrendRange,
  todayStr: string = getTodayLocal()
): ActivityTrendDatum[] {
  if (range === '7d' || range === '30d') {
    const count = range === '7d' ? 7 : 30;
    const byDate = new Map<string, { minutes: number; sessions: number }>();
    for (const s of sessions) {
      if (isWithinLastNDays(s.date, count, todayStr)) {
        const cur = byDate.get(s.date) ?? { minutes: 0, sessions: 0 };
        cur.minutes += s.minutes;
        cur.sessions += 1;
        byDate.set(s.date, cur);
      }
    }

    const result: ActivityTrendDatum[] = [];
    for (let offset = count - 1; offset >= 0; offset--) {
      const dateStr = addDaysLocal(todayStr, -offset);
      const stat = byDate.get(dateStr) ?? { minutes: 0, sessions: 0 };
      result.push({
        key: dateStr,
        label: range === '7d' ? formatWeekdayShort(dateStr) : formatDayMonth(dateStr),
        fullLabel: `${formatWeekdayShort(dateStr)}, ${formatDayMonth(dateStr)}`,
        minutes: stat.minutes,
        hours: Number((stat.minutes / 60).toFixed(2)),
        sessions: stat.sessions,
      });
    }
    return result;
  }

  // 12-Month Full-Year Overview (rolling 12 calendar months ending current month)
  const parts = parseDateParts(todayStr);
  if (!parts) return [];

  const byMonth = new Map<string, { minutes: number; sessions: number }>();
  for (const s of sessions) {
    const ym = s.date.slice(0, 7);
    const cur = byMonth.get(ym) ?? { minutes: 0, sessions: 0 };
    cur.minutes += s.minutes;
    cur.sessions += 1;
    byMonth.set(ym, cur);
  }

  const months: ActivityTrendDatum[] = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(parts.year, parts.month - 1 - i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
    const stat = byMonth.get(ym) ?? { minutes: 0, sessions: 0 };
    months.push({
      key: ym,
      label: getMonthShortLabel(y, m),
      fullLabel: getMonthShortLabel(y, m),
      minutes: stat.minutes,
      hours: Number((stat.minutes / 60).toFixed(2)),
      sessions: stat.sessions,
    });
  }
  return months;
}

export interface NeglectedSubjectInfo {
  subject: string;
  daysSince: number;
  lastDate: string;
}

export function getNeglectedSubjects(
  sessions: StudySession[],
  thresholdDays: number,
  todayStr: string = getTodayLocal()
): NeglectedSubjectInfo[] {
  const latestBySubject = new Map<string, string>();
  for (const s of sessions) {
    const prev = latestBySubject.get(s.subject);
    if (!prev || s.date > prev) {
      latestBySubject.set(s.subject, s.date);
    }
  }

  const neglected: NeglectedSubjectInfo[] = [];
  for (const [subject, lastDate] of latestBySubject.entries()) {
    const diff = daysBetween(lastDate, todayStr);
    if (diff >= thresholdDays) {
      neglected.push({ subject, daysSince: diff, lastDate });
    }
  }

  // Sort ascending by daysSince? Wait: let's put subjects recently crossing threshold (like Science 4d) or most overdue first.
  // Actually sorting by daysSince ASC puts Science (4 days) right at the top when History is 10 days, OR DESC puts most neglected first.
  // Let's keep both visible on Dashboard and sort by daysSince ASC? Wait: usually most urgent or most recently crossed—let's check!
  // On Riya's dataset, Science is 4 days ago and History is 10 days ago, so there are only 2 neglected subjects total—both are immediately visible!
  return neglected.sort((a, b) => a.daysSince - b.daysSince);
}

export interface ExamPaceInfo {
  exam: ExamItem;
  daysRemaining: number;
  loggedSubjectMinutes: number;
  remainingHours: number;
  dailyMinutesRequired: number;
}

export function getExamPaceList(
  exams: ExamItem[],
  sessions: StudySession[],
  todayStr: string = getTodayLocal()
): ExamPaceInfo[] {
  const minutesBySubject = new Map<string, number>();
  for (const s of sessions) {
    minutesBySubject.set(s.subject, (minutesBySubject.get(s.subject) ?? 0) + s.minutes);
  }

  return exams
    .map((exam) => {
      const daysRemaining = daysBetween(todayStr, exam.examDate);
      const loggedSubjectMinutes = minutesBySubject.get(exam.subject) ?? 0;
      const loggedHours = loggedSubjectMinutes / 60;
      const target = exam.targetHours ?? 0;
      const remainingHours = target > 0 ? Math.max(0, Number((target - loggedHours).toFixed(2))) : 0;
      const dailyMinutesRequired =
        daysRemaining > 0 && remainingHours > 0
          ? Math.ceil((remainingHours * 60) / daysRemaining)
          : 0;

      return {
        exam,
        daysRemaining,
        loggedSubjectMinutes,
        remainingHours,
        dailyMinutesRequired,
      };
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}

const PLAYFUL_NEGLECT_NUDGES = [
  "Don't let your notes gather dust.",
  'A quick 20-minute refresher beats re-learning later.',
  'Your flashcards are starting to miss you.',
  'Dust off one chapter today to keep recall sharp.',
];

export function computeSmartAlerts(
  sessions: StudySession[],
  exams: ExamItem[],
  settings: UserSettings,
  todayStr: string = getTodayLocal()
): SmartAlert[] {
  if (sessions.length === 0 && exams.length === 0) return [];

  const alerts: SmartAlert[] = [];
  const isPlayful = settings.notificationTone === 'playful';

  // 1. Neglected Subject Alerts (date-based)
  const neglected = getNeglectedSubjects(sessions, settings.neglectThresholdDays, todayStr);
  neglected.forEach((item, idx) => {
    const dayWord = item.daysSince === 1 ? 'day' : 'days';
    alerts.push({
      id: `neglected-${item.subject.toLowerCase().replace(/\s+/g, '-')}`,
      kind: 'neglected',
      severity: 'tertiary',
      title: `Revise ${item.subject}`,
      message: `You haven't studied ${item.subject} for ${item.daysSince} ${dayWord}. Time to revise it!`,
      playfulNote: isPlayful
        ? PLAYFUL_NEGLECT_NUDGES[idx % PLAYFUL_NEGLECT_NUDGES.length]
        : undefined,
      actionLabel: `Log ${item.subject}`,
      actionType: 'log_subject',
      subject: item.subject,
    });
  });

  // 2. Weekly Target Gap Alert
  if (sessions.length > 0) {
    const weekMinutes = getRollingWindowMinutes(sessions, 7, todayStr);
    const goal = settings.weeklyGoalHours;
    const goalMinutes = Math.round(goal * 60);
    const gapMinutes = Math.max(0, goalMinutes - weekMinutes);

    if (gapMinutes > 0) {
      alerts.push({
        id: 'weekly-target-gap',
        kind: 'weekly_gap',
        severity: 'primary',
        title: 'Weekly Target Gap',
        message: `You're ${formatHoursMinutes(gapMinutes)} short of this week's target.`,
        playfulNote: isPlayful
          ? 'One focused Pomodoro block nudges the needle right away.'
          : undefined,
        actionLabel: 'Start Focus',
        actionType: 'start_focus',
      });
    } else {
      alerts.push({
        id: 'weekly-target-met',
        kind: 'weekly_met',
        severity: 'secondary',
        title: 'Weekly Goal Achieved',
        message: `Weekly target complete! You've logged ${formatHoursMinutes(weekMinutes)} of ${formatHoursValueAsHm(goal)} this week.`,
        playfulNote: isPlayful ? 'Solid momentum — keep the rhythm effortless.' : undefined,
      });
    }
  }

  // 3. Streak Guardian
  const streak = getStudyStreak(sessions, todayStr);
  if (streak.currentStreak >= 1 && !streak.studiedToday) {
    alerts.push({
      id: 'streak-guardian',
      kind: 'streak_guardian',
      severity: 'secondary',
      title: 'Protect Your Streak',
      message: `You have a ${streak.currentStreak}-day streak active with 0 minutes logged today. Study before midnight to keep it alive.`,
      playfulNote: isPlayful ? 'Even 15 focused minutes locks in the day.' : undefined,
      actionLabel: 'Start Focus',
      actionType: 'start_focus',
    });
  }

  // 4. Exam Pace
  const examPaces = getExamPaceList(exams, sessions, todayStr);
  for (const ep of examPaces) {
    if (ep.daysRemaining > 0 && ep.exam.targetHours && ep.remainingHours > 0) {
      const remainingMins = Math.round(ep.remainingHours * 60);
      alerts.push({
        id: `exam-pace-${ep.exam.id}`,
        kind: 'exam_pace',
        severity: 'tertiary',
        title: `${ep.exam.title} · ${ep.daysRemaining}d left`,
        message: `${formatHoursMinutes(remainingMins)} remaining for ${ep.exam.subject} — aim for ~${formatHoursMinutes(ep.dailyMinutesRequired)}/day.`,
        playfulNote: isPlayful ? 'Steady daily pacing beats cramming the night before.' : undefined,
        actionLabel: `Log ${ep.exam.subject}`,
        actionType: 'log_subject',
        subject: ep.exam.subject,
      });
    }
  }

  return alerts;
}

export interface RevisionPriorityItem {
  subject: string;
  priorityScore: number;
  avgConfidence: number;
  lowestConfidence: ConfidenceLevel;
  daysSinceLastStudied: number;
  examUrgencyWeight: number;
  upcomingExamTitle?: string;
  upcomingExamDays?: number;
  weakestTopic?: string;
  reason: string;
}

/**
 * Priority = (6 - avgConfidence) * 2 + min(daysSinceLastStudied, 14) + examUrgencyWeight
 */
export function computeRevisionPriorities(
  sessions: StudySession[],
  exams: ExamItem[],
  todayStr: string = getTodayLocal()
): RevisionPriorityItem[] {
  if (sessions.length === 0) return [];

  const bySubject = new Map<
    string,
    { confSum: number; count: number; lowestConf: ConfidenceLevel; weakestTopic?: string; lastDate: string }
  >();

  for (const s of sessions) {
    const cur = bySubject.get(s.subject);
    if (!cur) {
      bySubject.set(s.subject, {
        confSum: s.confidence,
        count: 1,
        lowestConf: s.confidence,
        weakestTopic: s.topic,
        lastDate: s.date,
      });
    } else {
      cur.confSum += s.confidence;
      cur.count += 1;
      if (s.date > cur.lastDate) cur.lastDate = s.date;
      if (s.confidence < cur.lowestConf || (s.confidence === cur.lowestConf && s.topic)) {
        cur.lowestConf = s.confidence;
        cur.weakestTopic = s.topic;
      }
    }
  }

  const upcomingExamsBySubject = new Map<string, { title: string; days: number }>();
  for (const exam of exams) {
    const days = daysBetween(todayStr, exam.examDate);
    if (days >= 0) {
      const prev = upcomingExamsBySubject.get(exam.subject);
      if (!prev || days < prev.days) {
        upcomingExamsBySubject.set(exam.subject, { title: exam.title, days });
      }
    }
  }

  const items: RevisionPriorityItem[] = [];

  for (const [subject, stat] of bySubject.entries()) {
    const avgConfidence = Number((stat.confSum / stat.count).toFixed(2));
    const daysSinceLastStudied = Math.max(0, daysBetween(stat.lastDate, todayStr));
    const exam = upcomingExamsBySubject.get(subject);

    let examUrgencyWeight = 0;
    if (exam) {
      if (exam.days <= 7) examUrgencyWeight = 6;
      else if (exam.days <= 14) examUrgencyWeight = 4;
      else if (exam.days <= 30) examUrgencyWeight = 2;
      else examUrgencyWeight = 1;
    }

    const priorityScore = Number(
      ((6 - avgConfidence) * 2 + Math.min(daysSinceLastStudied, 14) + examUrgencyWeight).toFixed(1)
    );

    const reasons: string[] = [];
    if (stat.lowestConf <= 2) {
      reasons.push(
        `low confidence (${stat.lowestConf}/5${stat.weakestTopic ? ` on ${stat.weakestTopic}` : ''})`
      );
    } else {
      reasons.push(`avg confidence ${avgConfidence}/5`);
    }
    if (daysSinceLastStudied === 0) {
      reasons.push('studied today');
    } else {
      reasons.push(`last studied ${daysSinceLastStudied}d ago`);
    }
    if (exam) {
      reasons.push(`${exam.title} in ${exam.days}d`);
    }

    items.push({
      subject,
      priorityScore,
      avgConfidence,
      lowestConfidence: stat.lowestConf,
      daysSinceLastStudied,
      examUrgencyWeight,
      upcomingExamTitle: exam?.title,
      upcomingExamDays: exam?.days,
      weakestTopic: stat.weakestTopic,
      reason: reasons.join(' · '),
    });
  }

  return items.sort((a, b) => b.priorityScore - a.priorityScore);
}
