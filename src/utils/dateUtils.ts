const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_REGEX = /^(\d{2}):(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Returns today's date in the user's local calendar as YYYY-MM-DD.
 * Never uses toISOString() to prevent UTC off-by-one bugs.
 */
export function getTodayLocal(): string {
  const now = new Date();
  return formatLocalDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function getCurrentTime24h(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } | null {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = DATE_REGEX.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Strictly verifies that dateStr is a real Gregorian calendar date (YYYY-MM-DD).
 * Rejects blank strings, malformed dates, and impossible dates like 2026-02-30 or 2026-04-31.
 */
export function isValidCalendarDate(dateStr: string): boolean {
  const parts = parseDateParts(dateStr);
  if (!parts) return false;
  const dt = new Date(parts.year, parts.month - 1, parts.day);
  return (
    dt.getFullYear() === parts.year &&
    dt.getMonth() === parts.month - 1 &&
    dt.getDate() === parts.day
  );
}

/**
 * Exact integer day difference: (laterDate - earlierDate) in calendar days.
 * Positive when laterDate is after earlierDate, 0 when equal, negative when earlierDate is after laterDate.
 */
export function daysBetween(earlierDate: string, laterDate: string): number {
  const a = parseDateParts(earlierDate);
  const b = parseDateParts(laterDate);
  if (!a || !b) return NaN;
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / MS_PER_DAY);
}

export function isFutureDate(dateStr: string, todayStr: string = getTodayLocal()): boolean {
  if (!isValidCalendarDate(dateStr)) return false;
  return daysBetween(dateStr, todayStr) < 0;
}

/**
 * Validates a study log date: must be non-empty, real calendar date, and not in the future.
 */
export function validateStudyLogDate(
  dateStr: string,
  todayStr: string = getTodayLocal()
): { valid: boolean; error?: string } {
  const trimmed = dateStr.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a study date (YYYY-MM-DD).' };
  }
  if (!DATE_REGEX.test(trimmed)) {
    return { valid: false, error: 'Use the exact YYYY-MM-DD format (for example, 2026-03-14).' };
  }
  if (!isValidCalendarDate(trimmed)) {
    return { valid: false, error: `"${trimmed}" is not a real calendar date.` };
  }
  if (isFutureDate(trimmed, todayStr)) {
    return { valid: false, error: 'Study logs cannot be set to a future date.' };
  }
  return { valid: true };
}

/**
 * Checks whether dateStr falls within the last N calendar days ending today (inclusive).
 * For n = 7 ("This week"), valid diffs are 0, 1, 2, 3, 4, 5, 6 (today + 6 prior calendar days).
 */
export function isWithinLastNDays(
  dateStr: string,
  n: number,
  todayStr: string = getTodayLocal()
): boolean {
  if (!isValidCalendarDate(dateStr) || n <= 0) return false;
  const diff = daysBetween(dateStr, todayStr);
  return diff >= 0 && diff <= n - 1;
}

export function addDaysLocal(dateStr: string, deltaDays: number): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return getTodayLocal();
  const dt = new Date(parts.year, parts.month - 1, parts.day + deltaDays);
  return formatLocalDateParts(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function isValidTime24h(timeStr: string): boolean {
  const match = TIME_REGEX.exec(timeStr.trim());
  if (!match) return false;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function formatTime12h(time24: string): string {
  if (!isValidTime24h(time24)) return '12:00 PM';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function to24hTime(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${pad2(h24)}:${pad2(minute)}`;
}

export function from24hTime(time24: string): { hour12: number; minute: number; period: 'AM' | 'PM' } {
  if (!isValidTime24h(time24)) {
    return { hour12: 12, minute: 0, period: 'PM' };
  }
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const minute = Number(mStr);
  const period: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return { hour12, minute, period };
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatShortDate(dateStr: string): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return dateStr;
  return `${MONTH_SHORT[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

export function formatDayMonth(dateStr: string): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return dateStr;
  return `${MONTH_SHORT[parts.month - 1]} ${parts.day}`;
}

export function formatWeekdayShort(dateStr: string): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return '';
  const dt = new Date(parts.year, parts.month - 1, parts.day);
  return WEEKDAY_SHORT[dt.getDay()];
}

export function getMonthLabel(year: number, monthIndex: number): string {
  return `${MONTH_FULL[monthIndex]} ${year}`;
}

export function getMonthShortLabel(year: number, monthIndex: number): string {
  return `${MONTH_SHORT[monthIndex]} '${String(year).slice(2)}`;
}

export interface CalendarCell {
  dateStr: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export function getMonthCalendarGrid(
  year: number,
  monthIndex: number,
  todayStr: string = getTodayLocal()
): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = firstDay.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const dt = new Date(year, monthIndex - 1, prevMonthDays - i);
    const dateStr = formatLocalDateParts(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    cells.push({
      dateStr,
      day: dt.getDate(),
      inMonth: false,
      isToday: dateStr === todayStr,
      isFuture: daysBetween(dateStr, todayStr) < 0,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatLocalDateParts(year, monthIndex + 1, d);
    cells.push({
      dateStr,
      day: d,
      inMonth: true,
      isToday: dateStr === todayStr,
      isFuture: daysBetween(dateStr, todayStr) < 0,
    });
  }

  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const dt = new Date(year, monthIndex + 1, d);
    const dateStr = formatLocalDateParts(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    cells.push({
      dateStr,
      day: dt.getDate(),
      inMonth: false,
      isToday: dateStr === todayStr,
      isFuture: daysBetween(dateStr, todayStr) < 0,
    });
  }

  return cells;
}

export function getTimeOfDayGreeting(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatCleanNumber(value: number, maxDecimals: number = 2): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(maxDecimals));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function formatHoursMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

export function formatHoursValueAsHm(hours: number): string {
  if (!Number.isFinite(hours)) return '0:00';
  return formatHoursMinutes(Math.round(hours * 60));
}

export function formatHoursFixed(minutes: number): string {
  return formatHoursMinutes(minutes);
}

export function formatDurationHm(minutes: number): string {
  return formatHoursMinutes(minutes);
}
