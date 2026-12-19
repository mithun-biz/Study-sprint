import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysLocal,
  daysBetween,
  formatHoursMinutes,
  formatHoursValueAsHm,
  formatTime12h,
  from24hTime,
  isValidCalendarDate,
  isWithinLastNDays,
  to24hTime,
  validateStudyLogDate,
} from './dateUtils';

test('isValidCalendarDate rejects malformed and impossible calendar dates', () => {
  assert.equal(isValidCalendarDate(''), false);
  assert.equal(isValidCalendarDate('2026-2-5'), false);
  assert.equal(isValidCalendarDate('2026-02-30'), false);
  assert.equal(isValidCalendarDate('2026-02-29'), false); // 2026 is not a leap year
  assert.equal(isValidCalendarDate('2024-02-29'), true);  // 2024 is a leap year
  assert.equal(isValidCalendarDate('2026-04-31'), false);
  assert.equal(isValidCalendarDate('2026-13-01'), false);
  assert.equal(isValidCalendarDate('2026-00-10'), false);
  assert.equal(isValidCalendarDate('2026-12-14'), true);
});

test('validateStudyLogDate rejects blank, malformed, impossible, and future dates', () => {
  const today = '2026-12-14';
  assert.equal(validateStudyLogDate('', today).valid, false);
  assert.equal(validateStudyLogDate('not-a-date', today).valid, false);
  assert.equal(validateStudyLogDate('2026-02-30', today).valid, false);
  assert.equal(validateStudyLogDate('2026-12-15', today).valid, false);
  assert.equal(validateStudyLogDate('2026-12-14', today).valid, true);
  assert.equal(validateStudyLogDate('2026-01-01', today).valid, true);
});

test('daysBetween computes exact calendar day differences across month/year/DST boundaries', () => {
  assert.equal(daysBetween('2026-12-14', '2026-12-14'), 0);
  assert.equal(daysBetween('2026-12-10', '2026-12-14'), 4);
  assert.equal(daysBetween('2026-12-15', '2026-12-14'), -1);
  assert.equal(daysBetween('2025-12-31', '2026-01-01'), 1);
  // Across US spring-forward DST boundary
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);
});

test('isWithinLastNDays for n=7 strictly means today and the 6 calendar days before it', () => {
  const today = '2026-12-14';
  assert.equal(isWithinLastNDays('2026-12-14', 7, today), true);  // diff 0
  assert.equal(isWithinLastNDays('2026-12-08', 7, today), true);  // diff 6
  assert.equal(isWithinLastNDays('2026-12-07', 7, today), false); // diff 7 (outside!)
  assert.equal(isWithinLastNDays('2026-12-15', 7, today), false); // future
});

test('addDaysLocal handles negative and positive offsets cleanly', () => {
  assert.equal(addDaysLocal('2026-03-01', -1), '2026-02-28');
  assert.equal(addDaysLocal('2024-03-01', -1), '2024-02-29');
  assert.equal(addDaysLocal('2026-12-14', 12), '2026-12-26');
});

test('time conversion helpers format AM/PM and H:MM durations accurately', () => {
  assert.equal(formatTime12h('00:05'), '12:05 AM');
  assert.equal(formatTime12h('12:00'), '12:00 PM');
  assert.equal(formatTime12h('17:30'), '5:30 PM');
  assert.deepEqual(from24hTime('17:30'), { hour12: 5, minute: 30, period: 'PM' });
  assert.equal(to24hTime(12, 0, 'AM'), '00:00');
  assert.equal(to24hTime(12, 15, 'PM'), '12:15');
  assert.equal(to24hTime(5, 30, 'PM'), '17:30');
  assert.equal(formatHoursMinutes(180), '3:00');
  assert.equal(formatHoursMinutes(45), '0:45');
  assert.equal(formatHoursMinutes(95), '1:35');
  assert.equal(formatHoursValueAsHm(10), '10:00');
  assert.equal(formatHoursValueAsHm(0.75), '0:45');
});
