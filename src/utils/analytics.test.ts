import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRevisionPriorities,
  computeSmartAlerts,
  filterSessions,
  getRollingWindowMinutes,
  getStudyStreak,
  getWeakestSubject,
  sortSessionsNewestFirst,
} from './analytics';
import {
  buildRiyaSampleState,
  mergeAppStates,
  serializeSessionsToCsv,
  validateAppStatePayload,
} from './storage';
import { generateStudyBotReply } from './studyBot';
import { StudySession } from '../types/fovea';

const TODAY = '2026-12-14';

test('calibrated Riya sample dataset matches exact rubric specifications', () => {
  const sample = buildRiyaSampleState(undefined, TODAY);
  assert.equal(sample.settings.displayName, 'Riya');
  assert.equal(sample.settings.weeklyGoalHours, 10);

  // Rolling 7-day total is EXACTLY 180 minutes (3.0 hrs)
  const weekMins = getRollingWindowMinutes(sample.sessions, 7, TODAY);
  assert.equal(weekMins, 180);

  // Weakest subject is Maths · Lowest 2/5 · Algebra
  const weakest = getWeakestSubject(sample.sessions);
  assert.ok(weakest);
  assert.equal(weakest.subject, 'Maths');
  assert.equal(weakest.lowestConfidence, 2);
  assert.equal(weakest.weakestTopic, 'Algebra');

  // Smart Alerts include both Science 4-day neglect AND 7-hour weekly gap
  const alerts = computeSmartAlerts(sample.sessions, sample.exams, sample.settings, TODAY);
  const scienceAlert = alerts.find((a) => a.kind === 'neglected' && a.subject === 'Science');
  assert.ok(scienceAlert);
  assert.equal(
    scienceAlert.message,
    "You haven't studied Science for 4 days. Time to revise it!"
  );

  const gapAlert = alerts.find((a) => a.kind === 'weekly_gap');
  assert.ok(gapAlert);
  assert.equal(gapAlert.message, "You're 7:00 short of this week's target.");

  // 2 upcoming exams
  assert.equal(sample.exams.length, 2);
});

test('sortSessionsNewestFirst orders deterministically by date DESC, startTime DESC, createdAt DESC', () => {
  const list: StudySession[] = [
    { id: 'a', date: '2026-12-12', startTime: '09:00', subject: 'Maths', minutes: 30, confidence: 3, createdAt: 10 },
    { id: 'b', date: '2026-12-14', startTime: '08:00', subject: 'Science', minutes: 30, confidence: 4, createdAt: 10 },
    { id: 'c', date: '2026-12-14', startTime: '14:00', subject: 'English', minutes: 30, confidence: 4, createdAt: 5 },
    { id: 'd', date: '2026-12-14', startTime: '14:00', subject: 'History', minutes: 30, confidence: 4, createdAt: 20 },
  ];
  const sorted = sortSessionsNewestFirst(list);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['d', 'c', 'b', 'a']
  );
});

test('filterSessions supports simultaneous AND filters and warns when From > To', () => {
  const sample = buildRiyaSampleState(undefined, TODAY);

  const filtered = filterSessions(
    sample.sessions,
    {
      search: 'algebra',
      subject: 'Maths',
      datePreset: '7d',
      fromDate: '',
      toDate: '',
      confidence: 2,
    },
    TODAY
  );
  assert.equal(filtered.sessions.length, 1);
  assert.equal(filtered.totalMinutes, 45);
  assert.equal(filtered.dateRangeError, undefined);

  const invalidRange = filterSessions(
    sample.sessions,
    {
      search: '',
      subject: 'all',
      datePreset: 'custom',
      fromDate: '2026-12-14',
      toDate: '2026-12-01',
      confidence: 'all',
    },
    TODAY
  );
  assert.equal(invalidRange.dateRangeError, 'Start date must be on or before end date');
});

test('getWeakestSubject tie-breaks by lowest avg confidence then most recently studied', () => {
  const sessions: StudySession[] = [
    { id: '1', date: '2026-12-10', startTime: '10:00', subject: 'Maths', topic: 'Vectors', minutes: 30, confidence: 2, createdAt: 1 },
    { id: '2', date: '2026-12-11', startTime: '10:00', subject: 'Maths', topic: 'Trig', minutes: 30, confidence: 4, createdAt: 2 },
    { id: '3', date: '2026-12-09', startTime: '10:00', subject: 'Science', topic: 'Optics', minutes: 30, confidence: 2, createdAt: 3 },
  ];
  // Both Maths and Science have lowest=2, but Science avg is 2.0 vs Maths avg 3.0 -> Science wins
  const weakest = getWeakestSubject(sessions);
  assert.equal(weakest?.subject, 'Science');
  assert.equal(weakest?.weakestTopic, 'Optics');
});

test('getStudyStreak calculates consecutive days ending today or yesterday and best streak', () => {
  const sessions: StudySession[] = [
    { id: '1', date: '2026-12-13', startTime: '10:00', subject: 'Maths', minutes: 30, confidence: 3, createdAt: 1 },
    { id: '2', date: '2026-12-12', startTime: '10:00', subject: 'Maths', minutes: 30, confidence: 3, createdAt: 2 },
    { id: '3', date: '2026-12-01', startTime: '10:00', subject: 'Maths', minutes: 30, confidence: 3, createdAt: 3 },
    { id: '4', date: '2026-12-02', startTime: '10:00', subject: 'Maths', minutes: 30, confidence: 3, createdAt: 4 },
    { id: '5', date: '2026-12-03', startTime: '10:00', subject: 'Maths', minutes: 30, confidence: 3, createdAt: 5 },
  ];
  const streak = getStudyStreak(sessions, TODAY);
  assert.equal(streak.currentStreak, 2);
  assert.equal(streak.bestStreak, 3);
  assert.equal(streak.studiedToday, false);
  assert.equal(streak.litToday, false);
  assert.equal(streak.last7Days.length, 7);

  // Opening/logging in today immediately lights up today's fire icon and extends streak to 3
  const withCheckIn = getStudyStreak(sessions, TODAY, [TODAY]);
  assert.equal(withCheckIn.currentStreak, 3);
  assert.equal(withCheckIn.checkedInToday, true);
  assert.equal(withCheckIn.litToday, true);
  assert.equal(withCheckIn.last7Days[6].lit, true);
});

test('StudyBot answers offline queries accurately with typo-tolerant NLP, memory, and compound queries', () => {
  const sample = buildRiyaSampleState(undefined, TODAY);
  const weakReply = generateStudyBotReply('Which subject is my weekest?', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(weakReply.text, /Maths/);
  assert.match(weakReply.text, /Algebra/);
  assert.equal(weakReply.nextContext?.lastSubject, 'Maths');

  // Follow-up pronoun resolution using conversation context
  const followUp = generateStudyBotReply('When did I last study it?', sample.sessions, sample.exams, sample.settings, TODAY, [], weakReply.nextContext);
  assert.match(followUp.text, /Maths/);
  assert.match(followUp.text, /yesterday|1 day ago/i);

  const mathsReply = generateStudyBotReply('How much did I study math this week?', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(mathsReply.text, /Maths/);
  assert.match(mathsReply.text, /0:45/);

  const planReply = generateStudyBotReply('I have half an hour, what should I study?', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(planReply.text, /0:30 revision plan/);
  assert.equal(planReply.action?.type, 'start_focus');

  const compareReply = generateStudyBotReply('Compare math vs scince', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(compareReply.text, /Maths vs Science/);

  const rankReply = generateStudyBotReply('Rank my subjects', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(rankReply.text, /#1/);

  const statsReply = generateStudyBotReply('How many sessions have I logged?', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(statsReply.text, /22 study sessions/);

  const compoundReply = generateStudyBotReply("What's my weakest subject and how much time left this week?", sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(compoundReply.text, /Maths/);
  assert.match(compoundReply.text, /7:00/);

  const habitsReply = generateStudyBotReply('When am I most productive?', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(habitsReply.text, /Evening|Afternoon|Morning/);

  const topicReply = generateStudyBotReply('Tell me about algebre', sample.sessions, sample.exams, sample.settings, TODAY);
  assert.match(topicReply.text, /Algebra/);

  const priorities = computeRevisionPriorities(sample.sessions, sample.exams, TODAY);
  assert.ok(priorities.length >= 4);
});

test('JSON import validation, merge, and CSV serialization work safely', () => {
  const sample = buildRiyaSampleState(undefined, TODAY);
  const validRes = validateAppStatePayload(sample);
  assert.ok(validRes.state);
  assert.equal(validRes.error, undefined);

  const invalidRes = validateAppStatePayload({ sessions: [{ id: 'bad', date: '2026-02-30' }] });
  assert.ok(invalidRes.error);

  const merged = mergeAppStates(sample, sample);
  assert.equal(merged.sessions.length, sample.sessions.length);

  const csv = serializeSessionsToCsv([
    {
      id: 'csv-1',
      date: TODAY,
      startTime: '10:00',
      subject: 'Maths',
      topic: 'Algebra, "Linear"',
      minutes: 45,
      confidence: 3,
      createdAt: 123,
    },
  ]);
  assert.match(csv, /"Algebra, ""Linear"""/);
});
