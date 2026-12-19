export type ConfidenceLevel = 1 | 2 | 3 | 4 | 5;

export type PaletteId = 'indigo' | 'paper' | 'slate' | 'sage';
export type ColorMode = 'light' | 'dark';
export type AmbientMotionLevel = 'off' | 'subtle' | 'vivid';
export type NotificationTone = 'playful' | 'direct';
export type AmbientSoundId = 'off' | 'rain' | 'brown' | 'fireplace' | 'waves' | 'drone';

export type NavView =
  | 'dashboard'
  | 'history'
  | 'timer'
  | 'exams'
  | 'settings';

export interface StudySession {
  id: string;
  date: string;       // YYYY-MM-DD local (supports 30-day & full-year past logs)
  startTime: string;  // HH:MM 24h local (defaults to current time, displayed AM/PM)
  subject: string;    // required, non-empty trimmed string
  topic?: string;     // optional (e.g., "Algebra")
  minutes: number;    // required positive integer (1 to 1440)
  confidence: ConfidenceLevel;
  createdAt: number;  // timestamp for deterministic same-day tie-breaking
}

export interface ExamItem {
  id: string;
  title: string;
  subject: string;
  examDate: string;      // YYYY-MM-DD valid calendar date
  targetHours?: number;  // optional positive number
}

export interface UserSettings {
  displayName: string; // optional fictional nickname, default ""
  colorMode: ColorMode;
  palette: PaletteId;
  ambientMotion: AmbientMotionLevel; // default "subtle"
  showQuotes: boolean;               // default true
  weeklyGoalHours: number;           // default 10 (validated 0.5–168)
  neglectThresholdDays: number;      // default 3 (validated 1–30)
  pomodoroFocusMinutes: number;      // default 25
  pomodoroBreakMinutes: number;      // default 5
  strictFocusDefault: boolean;       // default false
  customSubjects: string[];          // merged with defaults: Maths, Science, English, History, Computer Science
  notificationTone: NotificationTone; // default "playful"
  notificationsEnabled: boolean;     // default false (opt-in Web Notification API)
  dailyReminderTime: string;         // HH:MM, default "18:00"
  soundEnabled: boolean;             // default true (master audio toggle)
  uiSoundsEnabled: boolean;          // default true (subtle tactile UI sounds)
  hapticsEnabled: boolean;           // default true (mobile vibration haptics)
  ambientSound: AmbientSoundId;      // default "off" (Focus Timer ambient soundscape)
  ambientVolume: number;             // default 0.45 (0.05 to 1.0)
  introBotEnabled: boolean;          // default true (first-start guide robot)
  lastReminderDate: string;          // YYYY-MM-DD
}

export interface AppState {
  version: 1;
  sessions: StudySession[];
  exams: ExamItem[];
  checkInDates: string[];
  settings: UserSettings;
}

export type DateRangePreset = 'all' | '7d' | '30d' | 'year' | 'custom';

export interface HistoryFilters {
  search: string;
  subject: string; // 'all' or subject name
  datePreset: DateRangePreset;
  fromDate: string;
  toDate: string;
  confidence: 'all' | ConfidenceLevel;
}

export type ChartRange = '7d' | '30d' | 'year' | 'all';
export type TrendRange = '7d' | '30d' | '12m';

export interface SmartAlert {
  id: string;
  kind: 'neglected' | 'weekly_gap' | 'weekly_met' | 'streak_guardian' | 'exam_pace';
  severity: 'primary' | 'secondary' | 'tertiary';
  title: string;
  message: string;
  playfulNote?: string;
  actionLabel?: string;
  actionType?: 'log_subject' | 'start_focus' | 'view_exams';
  subject?: string;
}

export interface SessionModalPrefill {
  date?: string;
  startTime?: string;
  subject?: string;
  topic?: string;
  minutes?: number;
  confidence?: ConfidenceLevel;
  fromFocusTimer?: boolean;
}

export const DEFAULT_SUBJECTS: readonly string[] = [
  'Maths',
  'Science',
  'English',
  'History',
  'Computer Science',
] as const;

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  1: 'Struggling',
  2: 'Shaky',
  3: 'Steady',
  4: 'Confident',
  5: 'Mastered',
};

export interface PaletteMeta {
  id: PaletteId;
  name: string;
  subtitle: string;
  vibe: string;
  lightSwatches: [string, string, string];
  darkSwatches: [string, string, string];
  lightCanvas: string;
  darkCanvas: string;
}

export const PALETTE_METAS: PaletteMeta[] = [
  {
    id: 'indigo',
    name: 'Observatory Indigo',
    subtitle: 'Deep Focus Space',
    vibe: 'Starlight dust motes & luminous radial drift',
    lightSwatches: ['#4F46E5', '#0891B2', '#7C3AED'],
    darkSwatches: ['#818CF8', '#22D3EE', '#C084FC'],
    lightCanvas: '#F5F7FC',
    darkCanvas: '#080D1B',
  },
  {
    id: 'paper',
    name: 'Warm Paper',
    subtitle: 'Sunlit Archival Library',
    vibe: 'Golden motes across diagonal window beams',
    lightSwatches: ['#B45309', '#C2410C', '#4D7C0F'],
    darkSwatches: ['#F59E0B', '#FB923C', '#A3E635'],
    lightCanvas: '#FAF6EF',
    darkCanvas: '#16120F',
  },
  {
    id: 'slate',
    name: 'Slate Studio',
    subtitle: 'Architectural Blueprint Lab',
    vibe: 'Precision grid glints & geometric markers',
    lightSwatches: ['#0F172A', '#0D9488', '#E11D48'],
    darkSwatches: ['#38BDF8', '#2DD4BF', '#FB7185'],
    lightCanvas: '#F3F5F8',
    darkCanvas: '#0D1016',
  },
  {
    id: 'sage',
    name: 'Botanical Sage',
    subtitle: 'Quiet Greenhouse Sanctuary',
    vibe: 'Rising pollen wisps & diffused canopy light',
    lightSwatches: ['#15803D', '#0F766E', '#CA8A04'],
    darkSwatches: ['#4ADE80', '#2DD4BF', '#FACC15'],
    lightCanvas: '#F2F6F3',
    darkCanvas: '#0B1510',
  },
];
