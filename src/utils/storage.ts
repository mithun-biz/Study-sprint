import {
  AmbientMotionLevel,
  AmbientSoundId,
  AppState,
  ColorMode,
  ConfidenceLevel,
  DEFAULT_SUBJECTS,
  ExamItem,
  NotificationTone,
  PaletteId,
  StudySession,
  UserSettings,
} from '../types/fovea';
import { addDaysLocal, getTodayLocal, isValidCalendarDate, isValidTime24h } from './dateUtils';

export const STORAGE_KEY = 'study_sprint_v1_state';
const LEGACY_STORAGE_KEY = 'fovea_v1_state';

const VALID_PALETTES: PaletteId[] = ['indigo', 'paper', 'slate', 'sage'];
const VALID_COLOR_MODES: ColorMode[] = ['light', 'dark'];
const VALID_AMBIENT: AmbientMotionLevel[] = ['off', 'subtle', 'vivid'];
const VALID_TONES: NotificationTone[] = ['playful', 'direct'];
const VALID_SOUNDS: AmbientSoundId[] = ['off', 'rain', 'brown', 'fireplace', 'waves', 'drone'];

export function createDefaultSettings(): UserSettings {
  return {
    displayName: '',
    colorMode: 'light',
    palette: 'indigo',
    ambientMotion: 'subtle',
    showQuotes: true,
    weeklyGoalHours: 10,
    neglectThresholdDays: 3,
    pomodoroFocusMinutes: 25,
    pomodoroBreakMinutes: 5,
    strictFocusDefault: false,
    customSubjects: [],
    notificationTone: 'playful',
    notificationsEnabled: false,
    dailyReminderTime: '18:00',
    soundEnabled: true,
    uiSoundsEnabled: true,
    hapticsEnabled: true,
    ambientSound: 'off',
    ambientVolume: 0.45,
    introBotEnabled: true,
    lastReminderDate: '',
  };
}

export function sanitizeCheckInDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && isValidCalendarDate(item.trim())) {
      valid.add(item.trim());
    }
  }
  return Array.from(valid).sort();
}

export function createEmptyState(todayStr: string = getTodayLocal()): AppState {
  return {
    version: 1,
    sessions: [],
    exams: [],
    checkInDates: [todayStr],
    settings: createDefaultSettings(),
  };
}

export function sanitizeSession(raw: unknown): StudySession | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const id = typeof r.id === 'string' && r.id.trim().length > 0 ? r.id.trim() : null;
  const date = typeof r.date === 'string' && isValidCalendarDate(r.date) ? r.date.trim() : null;
  const startTime =
    typeof r.startTime === 'string' && isValidTime24h(r.startTime) ? r.startTime.trim() : '12:00';
  const subject =
    typeof r.subject === 'string' && r.subject.trim().length > 0 ? r.subject.trim() : null;
  const topic =
    typeof r.topic === 'string' && r.topic.trim().length > 0 ? r.topic.trim() : undefined;
  const minutes =
    typeof r.minutes === 'number' &&
    Number.isInteger(r.minutes) &&
    r.minutes >= 1 &&
    r.minutes <= 1440
      ? r.minutes
      : null;
  const confidence =
    typeof r.confidence === 'number' &&
    Number.isInteger(r.confidence) &&
    r.confidence >= 1 &&
    r.confidence <= 5
      ? (r.confidence as ConfidenceLevel)
      : null;
  const createdAt =
    typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now();

  if (!id || !date || !subject || minutes === null || confidence === null) {
    return null;
  }

  return {
    id,
    date,
    startTime,
    subject,
    ...(topic ? { topic } : {}),
    minutes,
    confidence,
    createdAt,
  };
}

export function sanitizeExam(raw: unknown): ExamItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const id = typeof r.id === 'string' && r.id.trim().length > 0 ? r.id.trim() : null;
  const title = typeof r.title === 'string' && r.title.trim().length > 0 ? r.title.trim() : null;
  const subject =
    typeof r.subject === 'string' && r.subject.trim().length > 0 ? r.subject.trim() : null;
  const examDate =
    typeof r.examDate === 'string' && isValidCalendarDate(r.examDate) ? r.examDate.trim() : null;
  const targetHours =
    typeof r.targetHours === 'number' && Number.isFinite(r.targetHours) && r.targetHours > 0
      ? Number(r.targetHours.toFixed(2))
      : undefined;

  if (!id || !title || !subject || !examDate) return null;

  return {
    id,
    title,
    subject,
    examDate,
    ...(targetHours !== undefined ? { targetHours } : {}),
  };
}

export function sanitizeSettings(raw: unknown): UserSettings {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const r = raw as Record<string, unknown>;

  const weeklyGoalHours =
    typeof r.weeklyGoalHours === 'number' &&
    Number.isFinite(r.weeklyGoalHours) &&
    r.weeklyGoalHours >= 0.5 &&
    r.weeklyGoalHours <= 168
      ? Number(r.weeklyGoalHours.toFixed(2))
      : defaults.weeklyGoalHours;

  const neglectThresholdDays =
    typeof r.neglectThresholdDays === 'number' &&
    Number.isInteger(r.neglectThresholdDays) &&
    r.neglectThresholdDays >= 1 &&
    r.neglectThresholdDays <= 30
      ? r.neglectThresholdDays
      : defaults.neglectThresholdDays;

  const pomodoroFocusMinutes =
    typeof r.pomodoroFocusMinutes === 'number' &&
    Number.isInteger(r.pomodoroFocusMinutes) &&
    r.pomodoroFocusMinutes >= 5 &&
    r.pomodoroFocusMinutes <= 180
      ? r.pomodoroFocusMinutes
      : defaults.pomodoroFocusMinutes;

  const pomodoroBreakMinutes =
    typeof r.pomodoroBreakMinutes === 'number' &&
    Number.isInteger(r.pomodoroBreakMinutes) &&
    r.pomodoroBreakMinutes >= 1 &&
    r.pomodoroBreakMinutes <= 60
      ? r.pomodoroBreakMinutes
      : defaults.pomodoroBreakMinutes;

  const customSubjects = Array.isArray(r.customSubjects)
    ? Array.from(
        new Set(
          r.customSubjects
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
            .filter((s) => !DEFAULT_SUBJECTS.some((d) => d.toLowerCase() === s.toLowerCase()))
        )
      )
    : [];

  return {
    displayName: typeof r.displayName === 'string' ? r.displayName.slice(0, 40) : defaults.displayName,
    colorMode: VALID_COLOR_MODES.includes(r.colorMode as ColorMode)
      ? (r.colorMode as ColorMode)
      : defaults.colorMode,
    palette: VALID_PALETTES.includes(r.palette as PaletteId)
      ? (r.palette as PaletteId)
      : defaults.palette,
    ambientMotion: VALID_AMBIENT.includes(r.ambientMotion as AmbientMotionLevel)
      ? (r.ambientMotion as AmbientMotionLevel)
      : defaults.ambientMotion,
    showQuotes: typeof r.showQuotes === 'boolean' ? r.showQuotes : defaults.showQuotes,
    weeklyGoalHours,
    neglectThresholdDays,
    pomodoroFocusMinutes,
    pomodoroBreakMinutes,
    strictFocusDefault:
      typeof r.strictFocusDefault === 'boolean' ? r.strictFocusDefault : defaults.strictFocusDefault,
    customSubjects,
    notificationTone: VALID_TONES.includes(r.notificationTone as NotificationTone)
      ? (r.notificationTone as NotificationTone)
      : defaults.notificationTone,
    notificationsEnabled:
      typeof r.notificationsEnabled === 'boolean'
        ? r.notificationsEnabled
        : defaults.notificationsEnabled,
    dailyReminderTime:
      typeof r.dailyReminderTime === 'string' && isValidTime24h(r.dailyReminderTime)
        ? r.dailyReminderTime
        : defaults.dailyReminderTime,
    soundEnabled: typeof r.soundEnabled === 'boolean' ? r.soundEnabled : defaults.soundEnabled,
    uiSoundsEnabled:
      typeof r.uiSoundsEnabled === 'boolean' ? r.uiSoundsEnabled : defaults.uiSoundsEnabled,
    hapticsEnabled:
      typeof r.hapticsEnabled === 'boolean' ? r.hapticsEnabled : defaults.hapticsEnabled,
    ambientSound: VALID_SOUNDS.includes(r.ambientSound as AmbientSoundId)
      ? (r.ambientSound as AmbientSoundId)
      : defaults.ambientSound,
    ambientVolume:
      typeof r.ambientVolume === 'number' &&
      Number.isFinite(r.ambientVolume) &&
      r.ambientVolume >= 0.05 &&
      r.ambientVolume <= 1
        ? Number(r.ambientVolume.toFixed(2))
        : defaults.ambientVolume,
    introBotEnabled:
      typeof r.introBotEnabled === 'boolean' ? r.introBotEnabled : defaults.introBotEnabled,
    lastReminderDate:
      typeof r.lastReminderDate === 'string' && isValidCalendarDate(r.lastReminderDate)
        ? r.lastReminderDate
        : '',
  };
}

export function validateAppStatePayload(raw: unknown): { state?: AppState; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Backup file must contain a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sessions)) {
    return { error: 'Missing required "sessions" array in backup file.' };
  }

  const sessions: StudySession[] = [];
  for (const item of obj.sessions) {
    const clean = sanitizeSession(item);
    if (!clean) {
      return { error: 'Backup contains an invalid study session record.' };
    }
    sessions.push(clean);
  }

  const exams: ExamItem[] = [];
  if (obj.exams !== undefined) {
    if (!Array.isArray(obj.exams)) {
      return { error: 'Invalid "exams" field in backup file.' };
    }
    for (const item of obj.exams) {
      const clean = sanitizeExam(item);
      if (!clean) {
        return { error: 'Backup contains an invalid exam record.' };
      }
      exams.push(clean);
    }
  }

  const checkInDates = sanitizeCheckInDates(obj.checkInDates);
  const settings = sanitizeSettings(obj.settings);
  return {
    state: {
      version: 1,
      sessions,
      exams,
      checkInDates,
      settings,
    },
  };
}

export function loadState(): AppState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyState();
    const obj = parsed as Record<string, unknown>;

    const sessions = Array.isArray(obj.sessions)
      ? obj.sessions.map(sanitizeSession).filter((s): s is StudySession => s !== null)
      : [];
    const exams = Array.isArray(obj.exams)
      ? obj.exams.map(sanitizeExam).filter((e): e is ExamItem => e !== null)
      : [];
    const checkInDates = sanitizeCheckInDates(obj.checkInDates);
    const settings = sanitizeSettings(obj.settings);

    return {
      version: 1,
      sessions,
      exams,
      checkInDates,
      settings,
    };
  } catch {
    return createEmptyState();
  }
}

export function saveState(state: AppState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function mergeAppStates(current: AppState, incoming: AppState): AppState {
  const existingSessionIds = new Set(current.sessions.map((s) => s.id));
  const mergedSessions = [...current.sessions];
  for (const s of incoming.sessions) {
    if (!existingSessionIds.has(s.id)) {
      mergedSessions.push(s);
      existingSessionIds.add(s.id);
    }
  }

  const existingExamIds = new Set(current.exams.map((e) => e.id));
  const mergedExams = [...current.exams];
  for (const e of incoming.exams) {
    if (!existingExamIds.has(e.id)) {
      mergedExams.push(e);
      existingExamIds.add(e.id);
    }
  }

  const mergedCustomSubjects = Array.from(
    new Set([...current.settings.customSubjects, ...incoming.settings.customSubjects])
  );

  const mergedCheckInDates = Array.from(
    new Set([...(current.checkInDates ?? []), ...(incoming.checkInDates ?? [])])
  ).sort();

  return {
    version: 1,
    sessions: mergedSessions,
    exams: mergedExams,
    checkInDates: mergedCheckInDates,
    settings: {
      ...current.settings,
      customSubjects: mergedCustomSubjects,
    },
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeSessionsToCsv(sessions: StudySession[]): string {
  const header = ['id', 'date', 'startTime', 'subject', 'topic', 'minutes', 'confidence', 'createdAt'];
  const rows = sessions.map((s) =>
    [
      escapeCsvCell(s.id),
      escapeCsvCell(s.date),
      escapeCsvCell(s.startTime),
      escapeCsvCell(s.subject),
      escapeCsvCell(s.topic ?? ''),
      escapeCsvCell(s.minutes),
      escapeCsvCell(s.confidence),
      escapeCsvCell(s.createdAt),
    ].join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

/**
 * Generates the calibrated fictional "Riya" dataset relative to today's local calendar date.
 * - Rolling 7-day total is EXACTLY 180 minutes (3.0 hrs).
 * - Includes Maths · Algebra · 45 min · confidence 2 yesterday.
 * - Includes Science 4 days ago (with no newer Science session) so Science triggers a 4-day neglect alert.
 * - Weekly goal is 10 hours -> "You're 7 hours short of this week's target."
 * - 18 additional sessions span the last 30 days and past 11 months so all charts look rich immediately.
 * - 2 upcoming exams: Maths Midterm (+12 days), Science Lab Assessment (+20 days).
 */
export function buildRiyaSampleState(
  currentSettings?: Partial<UserSettings>,
  todayStr: string = getTodayLocal()
): AppState {
  const baseTime = 1_760_000_000_000;

  const last7DaysSpecs: Array<{
    daysAgo: number;
    startTime: string;
    subject: string;
    topic: string;
    minutes: number;
    confidence: ConfidenceLevel;
  }> = [
    {
      daysAgo: 1,
      startTime: '17:30',
      subject: 'Maths',
      topic: 'Algebra',
      minutes: 45,
      confidence: 2,
    },
    {
      daysAgo: 2,
      startTime: '19:15',
      subject: 'Computer Science',
      topic: 'Graph Traversal',
      minutes: 50,
      confidence: 4,
    },
    {
      daysAgo: 4,
      startTime: '16:40',
      subject: 'Science',
      topic: 'Organic Chemistry',
      minutes: 45,
      confidence: 3,
    },
    {
      daysAgo: 5,
      startTime: '18:05',
      subject: 'English',
      topic: 'Comparative Essay',
      minutes: 40,
      confidence: 4,
    },
  ];

  // Historical sessions outside the 7-day window (8 to 310 days ago)
  const historicalSpecs: Array<{
    daysAgo: number;
    startTime: string;
    subject: string;
    topic: string;
    minutes: number;
    confidence: ConfidenceLevel;
  }> = [
    { daysAgo: 8, startTime: '17:00', subject: 'Maths', topic: 'Quadratic Equations', minutes: 60, confidence: 3 },
    { daysAgo: 10, startTime: '18:20', subject: 'History', topic: 'Industrial Revolution', minutes: 55, confidence: 4 },
    { daysAgo: 12, startTime: '16:15', subject: 'Science', topic: 'Thermodynamics', minutes: 50, confidence: 3 },
    { daysAgo: 15, startTime: '20:00', subject: 'Computer Science', topic: 'Dynamic Programming', minutes: 65, confidence: 4 },
    { daysAgo: 18, startTime: '17:45', subject: 'English', topic: 'Rhetorical Analysis', minutes: 45, confidence: 5 },
    { daysAgo: 21, startTime: '15:30', subject: 'Maths', topic: 'Trigonometry Identities', minutes: 55, confidence: 3 },
    { daysAgo: 25, startTime: '19:00', subject: 'Science', topic: 'Wave Optics', minutes: 60, confidence: 3 },
    { daysAgo: 28, startTime: '18:10', subject: 'History', topic: 'Treaty of Versailles', minutes: 45, confidence: 4 },
    { daysAgo: 42, startTime: '17:20', subject: 'Computer Science', topic: 'Binary Search Trees', minutes: 70, confidence: 5 },
    { daysAgo: 64, startTime: '16:50', subject: 'Maths', topic: 'Linear Matrices', minutes: 65, confidence: 3 },
    { daysAgo: 92, startTime: '18:30', subject: 'Science', topic: 'Electromagnetism', minutes: 75, confidence: 4 },
    { daysAgo: 125, startTime: '17:15', subject: 'English', topic: 'Modernist Poetry', minutes: 50, confidence: 4 },
    { daysAgo: 158, startTime: '19:40', subject: 'History', topic: 'Cold War Geopolitics', minutes: 60, confidence: 4 },
    { daysAgo: 190, startTime: '16:00', subject: 'Computer Science', topic: 'SQL Indexing', minutes: 80, confidence: 5 },
    { daysAgo: 224, startTime: '18:00', subject: 'Maths', topic: 'Differential Calculus', minutes: 70, confidence: 3 },
    { daysAgo: 255, startTime: '17:30', subject: 'Science', topic: 'Cellular Respiration', minutes: 55, confidence: 4 },
    { daysAgo: 285, startTime: '19:10', subject: 'English', topic: 'Argumentative Structure', minutes: 45, confidence: 5 },
    { daysAgo: 315, startTime: '16:20', subject: 'History', topic: 'Silk Road Trade', minutes: 50, confidence: 4 },
  ];

  const allSpecs = [...last7DaysSpecs, ...historicalSpecs];
  const sessions: StudySession[] = allSpecs.map((spec, index) => ({
    id: `riya-demo-${index + 1}`,
    date: addDaysLocal(todayStr, -spec.daysAgo),
    startTime: spec.startTime,
    subject: spec.subject,
    topic: spec.topic,
    minutes: spec.minutes,
    confidence: spec.confidence,
    createdAt: baseTime + (allSpecs.length - index) * 1000,
  }));

  const exams: ExamItem[] = [
    {
      id: 'riya-exam-1',
      title: 'Maths Midterm',
      subject: 'Maths',
      examDate: addDaysLocal(todayStr, 12),
      targetHours: 14,
    },
    {
      id: 'riya-exam-2',
      title: 'Science Lab Assessment',
      subject: 'Science',
      examDate: addDaysLocal(todayStr, 20),
      targetHours: 12,
    },
  ];

  const defaults = createDefaultSettings();
  return {
    version: 1,
    sessions,
    exams,
    checkInDates: [todayStr],
    settings: {
      ...defaults,
      ...currentSettings,
      displayName: 'Riya',
      weeklyGoalHours: 10,
      neglectThresholdDays: 3,
    },
  };
}
