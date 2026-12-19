import { ExamItem, StudySession, UserSettings } from '../types/fovea';
import {
  computeRevisionPriorities,
  getAllSubjects,
  getCurrentYearMinutes,
  getExamPaceList,
  getNeglectedSubjects,
  getRollingWindowMinutes,
  getStrongestSubject,
  getStudyStreak,
  getWeakestSubject,
  sortSessionsNewestFirst,
} from './analytics';
import {
  addDaysLocal,
  daysBetween,
  formatHoursMinutes,
  formatHoursValueAsHm,
  formatShortDate,
  formatTime12h,
  formatWeekdayShort,
  getTodayLocal,
  isValidCalendarDate,
} from './dateUtils';

export interface StudyBotAction {
  label: string;
  type: 'log_subject' | 'start_focus';
  subject?: string;
  topic?: string;
  minutes?: number;
}

export interface StudyBotContext {
  lastIntent?: string;
  lastSubject?: string;
  lastTopic?: string;
}

export interface StudyBotReply {
  text: string;
  highlights?: string[];
  action?: StudyBotAction;
  suggestions?: string[];
  nextContext?: StudyBotContext;
}

export const STUDYBOT_QUICK_PROMPTS: string[] = [
  'Plan a 60 min session',
  'Which subject is my weakest?',
  'When am I most productive?',
  'Give me a weekly summary',
];

const SUBJECT_ALIASES: Record<string, string[]> = {
  maths: ['math', 'mathematics', 'maths', 'calc', 'calculus', 'algebra', 'geometry', 'trig', 'trigonometry', 'stats', 'statistics'],
  science: ['sci', 'science', 'physics', 'chemistry', 'chem', 'biology', 'bio', 'lab'],
  english: ['eng', 'english', 'literature', 'lit', 'writing', 'essay', 'grammar', 'reading'],
  history: ['hist', 'history', 'social', 'world', 'civics', 'geography'],
  'computer science': ['cs', 'compsci', 'comp sci', 'computer', 'coding', 'programming', 'code', 'algorithms', 'dsa', 'software'],
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'i', 'me', 'my', 'mine', 'we', 'our', 'you', 'your', 'it', 'its', 'this', 'that',
  'to', 'of', 'in', 'on', 'at', 'for', 'with', 'about', 'by', 'from',
  'as', 'into', 'do', 'does', 'did', 'have', 'has', 'had', 'can', 'could',
  'should', 'would', 'will', 'just', 'so', 'very', 'please', 'pls', 'hey',
  'bot', 'studybot', 'tell', 'show', 'give', 'get', 'any', 'some', 'much', 'many',
]);

const CONTRACTION_MAP: Array<[RegExp, string]> = [
  [/\bhaven['’]?t\b/g, 'have not'],
  [/\bhasn['’]?t\b/g, 'has not'],
  [/\bdidn['’]?t\b/g, 'did not'],
  [/\bdon['’]?t\b/g, 'do not'],
  [/\bcan['’]?t\b/g, 'cannot'],
  [/\bwon['’]?t\b/g, 'will not'],
  [/\bisn['’]?t\b/g, 'is not'],
  [/\baren['’]?t\b/g, 'are not'],
  [/\bwhat['’]?s\b/g, 'what is'],
  [/\bwhen['’]?s\b/g, 'when is'],
  [/\bwhere['’]?s\b/g, 'where is'],
  [/\bhow['’]?s\b/g, 'how is'],
  [/\bi['’]?m\b/g, 'i am'],
  [/\bi['’]?ve\b/g, 'i have'],
  [/\bi['’]?d\b/g, 'i would'],
  [/\bwanna\b/g, 'want to'],
  [/\bgonna\b/g, 'going to'],
  [/\bgotta\b/g, 'got to'],
  [/\bu\b/g, 'you'],
  [/\bur\b/g, 'your'],
  [/\bhrs\b/g, 'hours'],
  [/\bhr\b/g, 'hour'],
  [/\bmins\b/g, 'minutes'],
  [/\bmin\b/g, 'minute'],
  [/\bavg\b/g, 'average'],
  [/\bsubj\b/g, 'subject'],
  [/\bsubjs\b/g, 'subjects'],
  [/\bconf\b/g, 'confidence'],
  [/\bmidterms\b/g, 'midterm'],
  [/\bfinals\b/g, 'final'],
  [/\bquizzes\b/g, 'quiz'],
  [/\byest\b/g, 'yesterday'],
  [/\btmrw\b/g, 'tomorrow'],
];

function normalizeText(raw: string): string {
  let text = raw.toLowerCase();
  for (const [pattern, replacement] of CONTRACTION_MAP) {
    text = text.replace(pattern, replacement);
  }
  return text
    .replace(/[^a-z0-9:\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemToken(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ied') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 4 && !word.endsWith('ses')) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

function tokenize(normalized: string): string[] {
  return normalized.split(' ').filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  if (Math.abs(a.length - b.length) > 2) return 99;

  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function tokenMatchesWord(token: string, keyword: string): boolean {
  if (token === keyword) return true;
  const stemmedT = stemToken(token);
  const stemmedK = stemToken(keyword);
  if (stemmedT === stemmedK) return true;
  if (stemmedK.length >= 4 && stemmedT.startsWith(stemmedK)) return true;
  if (stemmedT.length >= 4 && stemmedK.startsWith(stemmedT)) return true;
  const maxDist = keyword.length >= 7 ? 2 : keyword.length >= 4 ? 1 : 0;
  if (maxDist === 0) return false;
  return (
    levenshtein(token, keyword) <= maxDist ||
    (stemmedT.length >= 4 && stemmedK.length >= 4 && levenshtein(stemmedT, stemmedK) <= 1)
  );
}

function scoreSignals(
  normalized: string,
  tokens: string[],
  phrases: Array<string | { term: string; weight: number }>
): number {
  let score = 0;
  for (const item of phrases) {
    const term = typeof item === 'string' ? item : item.term;
    const weight = typeof item === 'string' ? (term.includes(' ') ? 2.6 : 1.2) : item.weight;

    if (term.includes(' ')) {
      if (normalized.includes(term)) {
        score += weight;
      } else {
        // Fuzzy multi-word phrase match (every word in phrase matches a token)
        const parts = term.split(' ');
        if (parts.length <= 3 && parts.every((p) => tokens.some((t) => tokenMatchesWord(t, p)))) {
          score += weight * 0.75;
        }
      }
    } else if (tokens.some((t) => tokenMatchesWord(t, term))) {
      score += weight;
    }
  }
  return score;
}

function extractSubjects(normalized: string, tokens: string[], allSubjects: string[]): string[] {
  const found: string[] = [];
  const meaningfulTokens = tokens.filter((t) => !STOP_WORDS.has(t) && t.length >= 2);

  for (const sub of allSubjects) {
    const subLower = sub.toLowerCase();
    const escaped = subLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(normalized)) {
      found.push(sub);
      continue;
    }

    const aliases = SUBJECT_ALIASES[subLower] ?? [];
    if (
      aliases.some((alias) =>
        alias.includes(' ')
          ? normalized.includes(alias)
          : meaningfulTokens.some((t) => tokenMatchesWord(t, alias))
      )
    ) {
      found.push(sub);
      continue;
    }

    const subWords = subLower.split(/\s+/).filter((w) => w.length >= 4);
    if (
      subWords.length > 0 &&
      subWords.every((sw) => meaningfulTokens.some((t) => tokenMatchesWord(t, sw)))
    ) {
      found.push(sub);
    }
  }

  return found;
}

function extractMatchedTopic(
  normalized: string,
  tokens: string[],
  sessions: StudySession[]
): { topic: string; subject: string } | null {
  const uniqueTopics = new Map<string, string>();
  for (const s of sessions) {
    if (s.topic && s.topic.trim().length >= 3) {
      const key = s.topic.trim().toLowerCase();
      if (!uniqueTopics.has(key)) {
        uniqueTopics.set(key, s.topic.trim());
      }
    }
  }

  const meaningful = tokens.filter((t) => !STOP_WORDS.has(t) && t.length >= 4);
  for (const [lowerTopic, originalTopic] of uniqueTopics.entries()) {
    if (normalized.includes(lowerTopic)) {
      const match = sessions.find((s) => s.topic?.trim().toLowerCase() === lowerTopic);
      if (match) return { topic: originalTopic, subject: match.subject };
    }
    const topicWords = lowerTopic.split(/\s+/).filter((w) => w.length >= 4);
    if (
      topicWords.length > 0 &&
      topicWords.some((tw) => meaningful.some((t) => tokenMatchesWord(t, tw)))
    ) {
      const match = sessions.find((s) => s.topic?.trim().toLowerCase() === lowerTopic);
      if (match) return { topic: originalTopic, subject: match.subject };
    }
  }
  return null;
}

function extractRequestedMinutes(normalized: string): number | null {
  const hmMatch = normalized.match(/\b(\d{1,2}):(\d{2})\b/);
  if (hmMatch) {
    const mins = Number(hmMatch[1]) * 60 + Number(hmMatch[2]);
    if (mins >= 10 && mins <= 480) return mins;
  }

  if (normalized.includes('half an hour') || normalized.includes('half hour')) {
    return 30;
  }
  if (normalized.includes('an hour') || normalized.includes('one hour')) {
    return 60;
  }
  if (normalized.includes('couple hours') || normalized.includes('two hours')) {
    return 120;
  }

  const hrMatch = normalized.match(/\b(\d+(?:\.\d+)?)\s*(?:h|hour|hours)\b/);
  if (hrMatch) {
    const mins = Math.round(Number(hrMatch[1]) * 60);
    if (mins >= 10 && mins <= 480) return mins;
  }

  const minMatch = normalized.match(/\b(\d{1,3})\s*(?:m|minute|minutes)\b/);
  if (minMatch) {
    const mins = Number(minMatch[1]);
    if (mins >= 10 && mins <= 480) return mins;
  }

  return null;
}

interface TimeFilterInfo {
  kind: 'today' | 'yesterday' | 'specific_date' | 'last_n_days' | 'year' | 'all';
  days?: number;
  dateStr?: string;
  label: string;
}

function extractTimeFilter(
  normalized: string,
  tokens: string[],
  todayStr: string
): TimeFilterInfo | null {
  // Explicit YYYY-MM-DD date
  const isoMatch = normalized.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch && isValidCalendarDate(isoMatch[1])) {
    return {
      kind: 'specific_date',
      dateStr: isoMatch[1],
      label: formatShortDate(isoMatch[1]),
    };
  }

  // "N days ago"
  const daysAgoMatch = normalized.match(/\b(\d{1,3})\s*days?\s*ago\b/);
  if (daysAgoMatch) {
    const d = Math.min(365, Math.max(1, Number(daysAgoMatch[1])));
    const targetDate = addDaysLocal(todayStr, -d);
    return {
      kind: 'specific_date',
      dateStr: targetDate,
      label: `${d} days ago (${formatShortDate(targetDate)})`,
    };
  }

  // "last/past N days"
  const lastNDaysMatch = normalized.match(/\b(?:last|past|over)\s+(\d{1,3})\s*days?\b/);
  if (lastNDaysMatch) {
    const n = Math.min(365, Math.max(1, Number(lastNDaysMatch[1])));
    return { kind: 'last_n_days', days: n, label: `last ${n} days` };
  }

  if (scoreSignals(normalized, tokens, ['yesterday']) > 0) {
    return { kind: 'yesterday', dateStr: addDaysLocal(todayStr, -1), label: 'yesterday' };
  }
  if (scoreSignals(normalized, tokens, ['today', 'tonight', 'so far today']) > 0) {
    return { kind: 'today', dateStr: todayStr, label: 'today' };
  }
  if (scoreSignals(normalized, tokens, ['this week', 'past week', 'weekly', 'last week']) > 0) {
    return { kind: 'last_n_days', days: 7, label: 'last 7 days' };
  }
  if (scoreSignals(normalized, tokens, ['this month', 'past month', 'monthly', '30 days']) > 0) {
    return { kind: 'last_n_days', days: 30, label: 'last 30 days' };
  }
  if (scoreSignals(normalized, tokens, ['this year', 'yearly', 'annual', '12 month']) > 0) {
    return { kind: 'year', label: 'this year' };
  }
  if (scoreSignals(normalized, tokens, ['all time', 'overall', 'ever']) > 0) {
    return { kind: 'all', label: 'all time' };
  }

  return null;
}

function getTimeBucketLabel(startTime: string): 'Morning' | 'Afternoon' | 'Evening' | 'Night' {
  const hr = Number(startTime.split(':')[0] ?? 12);
  if (hr >= 5 && hr < 12) return 'Morning';
  if (hr >= 12 && hr < 17) return 'Afternoon';
  if (hr >= 17 && hr < 22) return 'Evening';
  return 'Night';
}

function getMinutesForScope(
  sessions: StudySession[],
  scope: TimeFilterInfo | null,
  todayStr: string
): number {
  if (!scope || scope.kind === 'all') {
    return sessions.reduce((sum, s) => sum + s.minutes, 0);
  }
  if (scope.kind === 'today' || scope.kind === 'yesterday' || scope.kind === 'specific_date') {
    return sessions
      .filter((s) => s.date === scope.dateStr)
      .reduce((sum, s) => sum + s.minutes, 0);
  }
  if (scope.kind === 'last_n_days') {
    return getRollingWindowMinutes(sessions, scope.days ?? 7, todayStr);
  }
  return getCurrentYearMinutes(sessions, todayStr);
}

function formatSubjectSummary(
  sub: string,
  sessions: StudySession[],
  exams: ExamItem[],
  todayStr: string,
  timeFilter: TimeFilterInfo | null,
  normalized: string,
  tokens: string[]
): StudyBotReply {
  const subSessions = sortSessionsNewestFirst(sessions.filter((s) => s.subject === sub));
  if (subSessions.length === 0) {
    return {
      text: `You haven't logged any sessions for ${sub} yet. Start a 25-minute Focus Timer block to build a baseline.`,
      action: { label: `Log ${sub}`, type: 'log_subject', subject: sub },
      suggestions: ['What should I study today?', 'Show all my subjects'],
      nextContext: { lastIntent: 'subject_detail', lastSubject: sub },
    };
  }

  const totalMin = subSessions.reduce((sum, s) => sum + s.minutes, 0);
  const weekMin = getRollingWindowMinutes(subSessions, 7, todayStr);
  const monthMin = getRollingWindowMinutes(subSessions, 30, todayStr);
  const avgConf = Number(
    (subSessions.reduce((sum, s) => sum + s.confidence, 0) / subSessions.length).toFixed(2)
  );
  const minConf = Math.min(...subSessions.map((s) => s.confidence));
  const latest = subSessions[0];
  const daysSince = Math.max(0, daysBetween(latest.date, todayStr));
  const weakestSession = [...subSessions].sort((a, b) => a.confidence - b.confidence)[0];
  const weakestTopic = weakestSession?.topic;

  // Sub-question: "When did I last study X?"
  if (scoreSignals(normalized, tokens, ['when', 'last studied', 'last time', 'how long ago']) >= 1.2) {
    const agoText = daysSince === 0 ? 'today' : daysSince === 1 ? 'yesterday' : `${daysSince} days ago`;
    return {
      text: `You last studied ${sub} ${agoText} (${latest.date} at ${formatTime12h(latest.startTime)}) for ${formatHoursMinutes(latest.minutes)}${latest.topic ? ` on "${latest.topic}"` : ''}, rating confidence ${latest.confidence}/5.`,
      highlights: [
        `Last: ${agoText}`,
        `Duration: ${formatHoursMinutes(latest.minutes)}`,
        `Confidence: ${latest.confidence}/5`,
      ],
      action: { label: `Log ${sub}`, type: 'log_subject', subject: sub, topic: weakestTopic },
      suggestions: [`What topics did I cover in ${sub}?`, `Am I improving in ${sub}?`],
      nextContext: { lastIntent: 'subject_recency', lastSubject: sub, lastTopic: latest.topic },
    };
  }

  // Sub-question: "What topics did I study in X?"
  if (scoreSignals(normalized, tokens, ['topic', 'topics', 'chapter', 'chapters', 'covered', 'learned', 'what did i']) >= 1.2) {
    const topicMap = new Map<string, { mins: number; conf: number }>();
    for (const s of subSessions) {
      const name = s.topic?.trim() || 'General review';
      const cur = topicMap.get(name);
      if (!cur) {
        topicMap.set(name, { mins: s.minutes, conf: s.confidence });
      } else {
        cur.mins += s.minutes;
        cur.conf = Math.min(cur.conf, s.confidence);
      }
    }
    const list = Array.from(topicMap.entries())
      .slice(0, 5)
      .map(([name, info]) => `${name} (${formatHoursMinutes(info.mins)}, ${info.conf}/5)`);
    return {
      text: `Topics you've logged in ${sub}: ${list.join(', ')}.`,
      highlights: [
        `Total ${sub}: ${formatHoursMinutes(totalMin)}`,
        `${topicMap.size} topic${topicMap.size === 1 ? '' : 's'}`,
      ],
      action: { label: `Revise ${sub}`, type: 'log_subject', subject: sub, topic: weakestTopic },
      suggestions: [`When did I last study ${sub}?`, `Compare ${sub} with my strongest subject`],
      nextContext: { lastIntent: 'subject_topics', lastSubject: sub, lastTopic: weakestTopic },
    };
  }

  // Sub-question: "Am I improving in X?"
  if (scoreSignals(normalized, tokens, ['improve', 'improving', 'progress', 'getting better', 'trend']) >= 1.2) {
    if (subSessions.length < 2) {
      return {
        text: `You have 1 ${sub} session so far (${latest.confidence}/5 confidence). Log one more session to track your improvement trend.`,
        action: { label: `Log ${sub}`, type: 'log_subject', subject: sub },
        nextContext: { lastIntent: 'subject_trend', lastSubject: sub },
      };
    }
    const oldest = subSessions[subSessions.length - 1];
    const diff = latest.confidence - oldest.confidence;
    const trendMsg =
      diff > 0
        ? `improving (+${diff} confidence from ${oldest.confidence}/5 to ${latest.confidence}/5)`
        : diff < 0
          ? `dipping (${oldest.confidence}/5 down to ${latest.confidence}/5 — worth a focused refresher)`
          : `holding steady at ${latest.confidence}/5`;
    return {
      text: `In ${sub}, your confidence is ${trendMsg}. You've put in ${formatHoursMinutes(weekMin)} over the last 7 days and ${formatHoursMinutes(totalMin)} overall.`,
      highlights: [
        `Latest: ${latest.confidence}/5`,
        `Avg: ${avgConf}/5`,
        `7-Day: ${formatHoursMinutes(weekMin)}`,
      ],
      action: { label: `Log ${sub}`, type: 'log_subject', subject: sub, topic: weakestTopic },
      nextContext: { lastIntent: 'subject_trend', lastSubject: sub, lastTopic: weakestTopic },
    };
  }

  // Sub-question: exam for this subject
  const subExam = getExamPaceList(exams, sessions, todayStr).find(
    (e) => e.exam.subject === sub && e.daysRemaining >= 0
  );
  if (scoreSignals(normalized, tokens, ['exam', 'test', 'midterm', 'final', 'quiz', 'ready']) >= 1.2) {
    if (!subExam) {
      return {
        text: `You don't have an upcoming exam scheduled for ${sub}. You've logged ${formatHoursMinutes(totalMin)} total with ${avgConf}/5 average confidence.`,
        nextContext: { lastIntent: 'subject_exam', lastSubject: sub },
      };
    }
    const remMins = Math.round(subExam.remainingHours * 60);
    return {
      text: `Your ${subExam.exam.title} (${sub}) is in ${subExam.daysRemaining} day${subExam.daysRemaining === 1 ? '' : 's'} (${formatShortDate(subExam.exam.examDate)}). You've logged ${formatHoursMinutes(subExam.loggedSubjectMinutes)}${subExam.exam.targetHours ? ` of ${formatHoursValueAsHm(subExam.exam.targetHours)} (${formatHoursMinutes(remMins)} left, ~${formatHoursMinutes(subExam.dailyMinutesRequired)}/day)` : ''}.`,
      highlights: [
        `${subExam.daysRemaining}d left`,
        `Logged: ${formatHoursMinutes(subExam.loggedSubjectMinutes)}`,
        ...(subExam.dailyMinutesRequired > 0 ? [`Pace: ${formatHoursMinutes(subExam.dailyMinutesRequired)}/day`] : []),
      ],
      action: { label: `Log ${sub}`, type: 'log_subject', subject: sub, topic: weakestTopic },
      nextContext: { lastIntent: 'subject_exam', lastSubject: sub, lastTopic: weakestTopic },
    };
  }

  // Standard subject summary honoring time filter
  const scopedMins = getMinutesForScope(subSessions, timeFilter, todayStr);
  const lead = timeFilter
    ? `For ${timeFilter.label}, you've logged ${formatHoursMinutes(scopedMins)} of ${sub} (${formatHoursMinutes(totalMin)} all time)`
    : `You've logged ${formatHoursMinutes(totalMin)} across ${subSessions.length} ${sub} session${subSessions.length === 1 ? '' : 's'}`;
  const examNote = subExam ? ` Upcoming: ${subExam.exam.title} in ${subExam.daysRemaining}d.` : '';

  return {
    text: `${lead}. Average confidence is ${avgConf}/5 (lowest: ${minConf}/5${weakestTopic ? ` on ${weakestTopic}` : ''}), last studied ${daysSince === 0 ? 'today' : `${daysSince}d ago`}.${examNote}`,
    highlights: [
      `7-Day: ${formatHoursMinutes(weekMin)}`,
      `30-Day: ${formatHoursMinutes(monthMin)}`,
      `Avg: ${avgConf}/5`,
    ],
    action: { label: `Log ${sub}`, type: 'log_subject', subject: sub, topic: weakestTopic },
    suggestions: [`What topics did I cover in ${sub}?`, `Am I improving in ${sub}?`, 'Plan a 45 min session'],
    nextContext: { lastIntent: 'subject_detail', lastSubject: sub, lastTopic: weakestTopic },
  };
}

export function generateStudyBotReply(
  question: string,
  sessions: StudySession[],
  exams: ExamItem[],
  settings: UserSettings,
  todayStr: string = getTodayLocal(),
  checkInDates: string[] = [],
  context: StudyBotContext = {}
): StudyBotReply {
  const normalized = normalizeText(question);
  const tokens = tokenize(normalized);

  // 0. Conversational greetings / thanks / capabilities
  const greetingHit =
    tokens.length <= 5 &&
    scoreSignals(normalized, tokens, ['hi', 'hello', 'hey', 'yo', 'sup', 'good morning', 'good afternoon', 'good evening', 'howdy']) > 0;
  if (greetingHit) {
    const name = settings.displayName.trim();
    const weekMin = getRollingWindowMinutes(sessions, 7, todayStr);
    const streak = getStudyStreak(sessions, todayStr, checkInDates);
    return {
      text: `Hey${name ? ` ${name}` : ''}! You're on a ${streak.currentStreak}-day streak with ${formatHoursMinutes(weekMin)} logged this week. Ask me anything — like a timed study plan, subject rankings, comparisons, weakest topics, exam pace, or study habits.`,
      highlights: [`Week: ${formatHoursMinutes(weekMin)}`, `Streak: ${streak.currentStreak}d`],
      suggestions: ['What should I study today?', 'Plan a 60 min session', 'Rank my subjects'],
      nextContext: context,
    };
  }

  if (
    tokens.length <= 6 &&
    scoreSignals(normalized, tokens, ['thanks', 'thank you', 'thx', 'appreciate', 'awesome', 'great', 'nice', 'cool', 'bye', 'goodbye']) > 0
  ) {
    return {
      text: 'Anytime! Keep up the momentum — even a short focused session today makes a difference.',
      nextContext: context,
    };
  }

  if (
    scoreSignals(normalized, tokens, [
      'help', 'what can you do', 'commands', 'features', 'capabilities', 'how do i use', 'examples',
    ]) >= 1.2
  ) {
    return {
      text: 'I understand natural questions and typos 100% offline. Try asking: "Plan a 45 min study block", "Compare Maths vs Science", "Rank my subjects", "What topics did I cover in Maths?", "When am I most productive?", "How many days until my next exam?", "What did I study yesterday?", or follow-ups like "Tell me more about it".',
      highlights: ['Timed Plans', 'Comparisons', 'Subject Rankings', 'Habit Insights', 'Follow-ups'],
      suggestions: ['Plan a 45 min session', 'Rank my subjects', 'When am I most productive?'],
      nextContext: context,
    };
  }

  if (sessions.length === 0 && exams.length === 0) {
    return {
      text: 'You have no study sessions logged yet. Log your first session (or load sample data) and I will compute timed revision plans, weakest topics, subject rankings, study habits, and exam pace offline.',
      action: { label: 'Log First Session', type: 'log_subject' },
      nextContext: context,
    };
  }

  // Entity Extraction
  const allSubjects = getAllSubjects(sessions, settings.customSubjects);
  let mentionedSubjects = extractSubjects(normalized, tokens, allSubjects);
  const matchedTopic = extractMatchedTopic(normalized, tokens, sessions);
  const requestedMinutes = extractRequestedMinutes(normalized);
  const timeFilter = extractTimeFilter(normalized, tokens, todayStr);

  // Follow-up Pronoun / Context Resolution ("how much did I study it?", "what about last month?", "tell me more", "why?")
  const hasFollowUpPronoun =
    mentionedSubjects.length === 0 &&
    Boolean(context.lastSubject) &&
    scoreSignals(normalized, tokens, [
      'about it', 'study it', 'in it', 'for it', 'that subject', 'this subject',
      'tell me more', 'more details', 'why', 'what about', 'its topics', 'improving in it',
    ]) > 0;

  if (hasFollowUpPronoun && context.lastSubject) {
    mentionedSubjects = [context.lastSubject];
  }

  // Handle "Compare X with my strongest/weakest subject"
  if (
    mentionedSubjects.length === 1 &&
    scoreSignals(normalized, tokens, ['compare', 'versus', 'vs']) > 0
  ) {
    const other =
      normalized.includes('weak')
        ? getWeakestSubject(sessions)?.subject
        : getStrongestSubject(sessions)?.subject;
    if (other && other !== mentionedSubjects[0]) {
      mentionedSubjects = [mentionedSubjects[0], other];
    }
  }

  // Weighted Intent Scoring
  const intentScores: Record<string, number> = {
    compare:
      (mentionedSubjects.length >= 2 ? 4.5 : 0) +
      scoreSignals(normalized, tokens, ['compare', 'versus', 'vs', 'difference between', 'better between']),
    plan:
      scoreSignals(normalized, tokens, [
        { term: 'plan', weight: 2.6 },
        { term: 'schedule', weight: 2.5 },
        { term: 'timetable', weight: 2.5 },
        { term: 'routine', weight: 2.2 },
        { term: 'what should i study', weight: 3.4 },
        { term: 'what to study', weight: 3.2 },
        { term: 'study today', weight: 2.8 },
        { term: 'revise next', weight: 2.8 },
        { term: 'study next', weight: 2.8 },
        { term: 'recommend', weight: 2.4 },
        { term: 'priority', weight: 2.4 },
        { term: 'focus on', weight: 2.0 },
        { term: 'i have', weight: 1.4 },
        { term: 'free time', weight: 1.8 },
      ]) + (requestedMinutes ? 2.8 : 0),
    rankings: scoreSignals(normalized, tokens, [
      { term: 'rank', weight: 2.8 },
      { term: 'ranking', weight: 2.8 },
      { term: 'most studied', weight: 3.0 },
      { term: 'least studied', weight: 3.0 },
      { term: 'most time', weight: 2.6 },
      { term: 'least time', weight: 2.6 },
      { term: 'breakdown by subject', weight: 3.0 },
      { term: 'all my subjects', weight: 2.8 },
      { term: 'list subjects', weight: 2.8 },
      { term: 'subject breakdown', weight: 3.0 },
      { term: 'which subject did i spend', weight: 2.8 },
    ]),
    weakest: scoreSignals(normalized, tokens, [
      { term: 'weakest', weight: 3.2 },
      { term: 'weak', weight: 2.4 },
      { term: 'struggling', weight: 2.6 },
      { term: 'struggle', weight: 2.4 },
      { term: 'lowest', weight: 2.5 },
      { term: 'worst', weight: 2.6 },
      { term: 'hardest', weight: 2.4 },
      { term: 'shaky', weight: 2.4 },
      { term: 'bad at', weight: 2.5 },
      { term: 'falling behind', weight: 2.2 },
    ]),
    strongest: scoreSignals(normalized, tokens, [
      { term: 'strongest', weight: 3.2 },
      { term: 'strong', weight: 2.2 },
      { term: 'best subject', weight: 3.2 },
      { term: 'top subject', weight: 3.0 },
      { term: 'highest confidence', weight: 3.0 },
      { term: 'mastered', weight: 2.4 },
      { term: 'good at', weight: 2.4 },
    ]),
    confidenceAudit: scoreSignals(normalized, tokens, [
      { term: 'confidence', weight: 2.2 },
      { term: 'mastery', weight: 2.4 },
      { term: 'ratings', weight: 2.2 },
      { term: 'weak spots', weight: 2.6 },
      { term: 'audit', weight: 2.4 },
    ]),
    goal: scoreSignals(normalized, tokens, [
      { term: 'goal', weight: 2.6 },
      { term: 'target', weight: 2.4 },
      { term: 'time left', weight: 3.0 },
      { term: 'hours left', weight: 3.0 },
      { term: 'remaining', weight: 2.2 },
      { term: 'short of', weight: 2.6 },
      { term: 'on track', weight: 2.6 },
      { term: 'hit my goal', weight: 3.0 },
      { term: 'quota', weight: 2.4 },
      { term: 'per day to hit', weight: 2.8 },
    ]),
    neglected: scoreSignals(normalized, tokens, [
      { term: 'neglected', weight: 3.2 },
      { term: 'neglect', weight: 2.8 },
      { term: 'ignored', weight: 2.8 },
      { term: 'overdue', weight: 2.8 },
      { term: 'forgot', weight: 2.6 },
      { term: 'forgotten', weight: 2.6 },
      { term: 'skipped', weight: 2.6 },
      { term: 'missed', weight: 2.2 },
      { term: 'have not studied', weight: 3.0 },
      { term: 'dusty', weight: 2.4 },
    ]),
    streak: scoreSignals(normalized, tokens, [
      { term: 'streak', weight: 3.2 },
      { term: 'consecutive', weight: 2.8 },
      { term: 'in a row', weight: 2.8 },
      { term: 'flame', weight: 2.5 },
      { term: 'fire', weight: 2.0 },
      { term: 'consistency', weight: 2.4 },
    ]),
    exams: scoreSignals(normalized, tokens, [
      { term: 'exam', weight: 2.8 },
      { term: 'exams', weight: 2.8 },
      { term: 'midterm', weight: 2.8 },
      { term: 'final', weight: 2.4 },
      { term: 'quiz', weight: 2.4 },
      { term: 'test', weight: 2.2 },
      { term: 'countdown', weight: 2.6 },
      { term: 'pace', weight: 2.2 },
      { term: 'assessment', weight: 2.5 },
      { term: 'deadline', weight: 2.4 },
    ]),
    habits: scoreSignals(normalized, tokens, [
      { term: 'productive', weight: 3.2 },
      { term: 'productivity', weight: 3.2 },
      { term: 'habit', weight: 2.6 },
      { term: 'pattern', weight: 2.5 },
      { term: 'best time', weight: 3.0 },
      { term: 'time of day', weight: 3.0 },
      { term: 'best day', weight: 2.8 },
      { term: 'weekday', weight: 2.5 },
      { term: 'morning', weight: 1.8 },
      { term: 'afternoon', weight: 1.8 },
      { term: 'evening', weight: 1.8 },
      { term: 'night', weight: 1.8 },
    ]),
    sessionStats: scoreSignals(normalized, tokens, [
      { term: 'how many sessions', weight: 3.2 },
      { term: 'session count', weight: 3.0 },
      { term: 'longest session', weight: 3.2 },
      { term: 'shortest session', weight: 3.2 },
      { term: 'average session', weight: 3.0 },
      { term: 'daily average', weight: 3.0 },
      { term: 'average per day', weight: 3.0 },
    ]),
    recap: scoreSignals(normalized, tokens, [
      { term: 'what did i study', weight: 3.2 },
      { term: 'what did i do', weight: 2.8 },
      { term: 'recent', weight: 2.4 },
      { term: 'last session', weight: 3.0 },
      { term: 'latest session', weight: 3.0 },
      { term: 'recap', weight: 2.6 },
      { term: 'yesterday', weight: 2.0 },
    ]) + (timeFilter?.kind === 'specific_date' ? 2.8 : 0),
    summary: scoreSignals(normalized, tokens, [
      { term: 'summary', weight: 3.0 },
      { term: 'weekly summary', weight: 3.5 },
      { term: 'report', weight: 2.6 },
      { term: 'overview', weight: 2.6 },
      { term: 'how am i doing', weight: 3.2 },
      { term: 'am i doing okay', weight: 3.0 },
      { term: 'digest', weight: 2.8 },
      { term: 'status', weight: 2.2 },
      { term: 'give me stats', weight: 2.6 },
    ]),
    totals: scoreSignals(normalized, tokens, [
      { term: 'total', weight: 2.2 },
      { term: 'volume', weight: 2.4 },
      { term: '30 day', weight: 2.4 },
      { term: 'full year', weight: 2.6 },
      { term: 'this year', weight: 2.4 },
      { term: 'all time', weight: 2.4 },
      { term: 'how much have i studied', weight: 2.8 },
      { term: 'how much did i study', weight: 2.6 },
    ]),
    coaching: scoreSignals(normalized, tokens, [
      { term: 'tip', weight: 2.4 },
      { term: 'advice', weight: 2.6 },
      { term: 'distracted', weight: 3.0 },
      { term: 'procrastinate', weight: 3.0 },
      { term: 'lazy', weight: 2.8 },
      { term: 'tired', weight: 2.6 },
      { term: 'burnout', weight: 3.0 },
      { term: 'stressed', weight: 2.8 },
      { term: 'motivate', weight: 2.8 },
      { term: 'unmotivated', weight: 3.0 },
      { term: 'encourage', weight: 2.8 },
      { term: 'roast', weight: 2.8 },
      { term: 'pomodoro', weight: 2.4 },
    ]),
  };

  // Direct Match 1: Head-to-Head Comparison of 2+ subjects
  if (mentionedSubjects.length >= 2 && intentScores.compare >= 2.5) {
    const [subA, subB] = mentionedSubjects;
    const statsFor = (sub: string) => {
      const list = sessions.filter((s) => s.subject === sub);
      const totalMin = list.reduce((sum, s) => sum + s.minutes, 0);
      const weekMin = getRollingWindowMinutes(list, 7, todayStr);
      const avgConf = list.length
        ? Number((list.reduce((sum, s) => sum + s.confidence, 0) / list.length).toFixed(2))
        : 0;
      return { sub, count: list.length, totalMin, weekMin, avgConf };
    };
    const a = statsFor(subA);
    const b = statsFor(subB);
    const needsMoreFocus = a.avgConf <= b.avgConf ? a.sub : b.sub;

    return {
      text: `${a.sub} vs ${b.sub}: You've logged ${formatHoursMinutes(a.totalMin)} in ${a.sub} (avg ${a.avgConf}/5, ${formatHoursMinutes(a.weekMin)} this week) compared to ${formatHoursMinutes(b.totalMin)} in ${b.sub} (avg ${b.avgConf}/5, ${formatHoursMinutes(b.weekMin)} this week). ${needsMoreFocus} currently needs more attention.`,
      highlights: [
        `${a.sub}: ${formatHoursMinutes(a.totalMin)} · ${a.avgConf}/5`,
        `${b.sub}: ${formatHoursMinutes(b.totalMin)} · ${b.avgConf}/5`,
      ],
      action: { label: `Log ${needsMoreFocus}`, type: 'log_subject', subject: needsMoreFocus },
      suggestions: [`What topics did I cover in ${needsMoreFocus}?`, 'Plan a 45 min session'],
      nextContext: { lastIntent: 'compare', lastSubject: needsMoreFocus },
    };
  }

  // Direct Match 2: Specific Topic Inquiry
  if (matchedTopic && intentScores.plan < 2.5 && intentScores.compare < 2.5) {
    const topicSessions = sortSessionsNewestFirst(
      sessions.filter((s) => s.topic?.trim().toLowerCase() === matchedTopic.topic.toLowerCase())
    );
    const totalMin = topicSessions.reduce((sum, s) => sum + s.minutes, 0);
    const avgConf = Number(
      (topicSessions.reduce((sum, s) => sum + s.confidence, 0) / topicSessions.length).toFixed(2)
    );
    const latest = topicSessions[0];
    return {
      text: `Topic "${matchedTopic.topic}" (${matchedTopic.subject}): ${formatHoursMinutes(totalMin)} across ${topicSessions.length} session${topicSessions.length === 1 ? '' : 's'}, average confidence ${avgConf}/5, last practiced on ${latest.date}.`,
      highlights: [
        `Time: ${formatHoursMinutes(totalMin)}`,
        `Confidence: ${avgConf}/5`,
        `Last: ${latest.date}`,
      ],
      action: {
        label: `Revise ${matchedTopic.topic}`,
        type: 'log_subject',
        subject: matchedTopic.subject,
        topic: matchedTopic.topic,
      },
      suggestions: [`How am I doing in ${matchedTopic.subject}?`, 'Plan a 30 min session'],
      nextContext: { lastIntent: 'topic', lastSubject: matchedTopic.subject, lastTopic: matchedTopic.topic },
    };
  }

  // Direct Match 3: Single Subject Query (unless explicitly asking for a general multi-subject plan)
  if (mentionedSubjects.length === 1 && intentScores.plan < 3.0) {
    return formatSubjectSummary(
      mentionedSubjects[0],
      sessions,
      exams,
      todayStr,
      timeFilter,
      normalized,
      tokens
    );
  }

  // Pick the highest-scoring intent cleanly
  const rankedIntents = Object.entries(intentScores)
    .filter(([, sc]) => sc >= 1.2)
    .sort((a, b) => b[1] - a[1]);

  const topIntent = rankedIntents[0]?.[0] ?? 'fallback';
  const secondIntent =
    rankedIntents.length >= 2 &&
    rankedIntents[1][1] >= 2.2 &&
    (normalized.includes(' and ') || normalized.includes('&'))
      ? rankedIntents[1][0]
      : null;

  const buildReplyForIntent = (intent: string): StudyBotReply => {
    switch (intent) {
      case 'plan': {
        const priorities = computeRevisionPriorities(sessions, exams, todayStr);
        if (priorities.length === 0) {
          return {
            text: 'Log your first session so I can build a personalized revision plan.',
            action: { label: 'Log Session', type: 'log_subject' },
          };
        }
        const top = priorities[0];
        const second = priorities[1];
        const third = priorities[2];

        if (requestedMinutes) {
          const blocks: string[] = [];
          if (requestedMinutes <= 35 || !second) {
            blocks.push(
              `${formatHoursMinutes(requestedMinutes)} on ${top.subject}${top.weakestTopic ? ` (${top.weakestTopic})` : ''}`
            );
          } else if (requestedMinutes <= 75 || !third) {
            const firstMin = Math.round(requestedMinutes * 0.6);
            const secondMin = requestedMinutes - firstMin;
            blocks.push(
              `${formatHoursMinutes(firstMin)} on ${top.subject}${top.weakestTopic ? ` (${top.weakestTopic})` : ''}`
            );
            blocks.push(
              `${formatHoursMinutes(secondMin)} on ${second.subject}${second.weakestTopic ? ` (${second.weakestTopic})` : ''}`
            );
          } else {
            const firstMin = Math.round(requestedMinutes * 0.45);
            const secondMin = Math.round(requestedMinutes * 0.35);
            const thirdMin = requestedMinutes - firstMin - secondMin;
            blocks.push(`${formatHoursMinutes(firstMin)} ${top.subject}${top.weakestTopic ? ` (${top.weakestTopic})` : ''}`);
            blocks.push(`${formatHoursMinutes(secondMin)} ${second.subject}`);
            blocks.push(`${formatHoursMinutes(thirdMin)} ${third.subject}`);
          }

          return {
            text: `Here is your ${formatHoursMinutes(requestedMinutes)} revision plan based on confidence, recency, and exams: ${blocks.join(' → ')}. Start with ${top.subject} while your focus is sharpest.`,
            highlights: blocks,
            action: { label: 'Start Focus Timer', type: 'start_focus' },
            suggestions: [`Why ${top.subject}?`, 'How much time left this week?', 'What is my exam pace?'],
            nextContext: { lastIntent: 'plan', lastSubject: top.subject, lastTopic: top.weakestTopic },
          };
        }

        const weekMins = getRollingWindowMinutes(sessions, 7, todayStr);
        const gapMins = Math.max(0, Math.round(settings.weeklyGoalHours * 60) - weekMins);
        const topicHint = top.weakestTopic ? ` (especially ${top.weakestTopic})` : '';
        const secondHint = second ? ` Follow up with ${second.subject} (${second.reason}).` : '';
        const goalHint =
          gapMins > 0
            ? ` You have ${formatHoursMinutes(gapMins)} remaining toward your weekly goal.`
            : ' You have already hit your weekly goal!';

        return {
          text: `Top priority today: ${top.subject}${topicHint} — priority score ${top.priorityScore} (${top.reason}).${secondHint}${goalHint}`,
          highlights: priorities
            .slice(0, 3)
            .map((p, idx) => `#${idx + 1} ${p.subject} · Score ${p.priorityScore}`),
          action: {
            label: `Log ${top.subject}`,
            type: 'log_subject',
            subject: top.subject,
            topic: top.weakestTopic,
          },
          suggestions: ['Plan a 45 min session', `How am I doing in ${top.subject}?`, 'Any neglected subjects?'],
          nextContext: { lastIntent: 'plan', lastSubject: top.subject, lastTopic: top.weakestTopic },
        };
      }

      case 'rankings': {
        const bySub = new Map<string, { mins: number; confSum: number; count: number }>();
        for (const s of sessions) {
          const scopeMatch =
            !timeFilter ||
            timeFilter.kind === 'all' ||
            (timeFilter.kind === 'last_n_days' && getRollingWindowMinutes([s], timeFilter.days ?? 7, todayStr) > 0) ||
            (timeFilter.kind === 'year' && getCurrentYearMinutes([s], todayStr) > 0) ||
            (timeFilter.dateStr && s.date === timeFilter.dateStr);
          if (!scopeMatch) continue;
          const cur = bySub.get(s.subject) ?? { mins: 0, confSum: 0, count: 0 };
          cur.mins += s.minutes;
          cur.confSum += s.confidence;
          cur.count += 1;
          bySub.set(s.subject, cur);
        }
        const sorted = Array.from(bySub.entries()).sort((a, b) => b[1].mins - a[1].mins);
        if (sorted.length === 0) {
          return { text: `No study sessions logged for ${timeFilter?.label ?? 'that range'}.` };
        }
        const askLeast = normalized.includes('least');
        const ordered = askLeast ? [...sorted].reverse() : sorted;
        const lines = ordered.map(
          ([sub, st], idx) => `#${idx + 1} ${sub} (${formatHoursMinutes(st.mins)}, avg ${(st.confSum / st.count).toFixed(1)}/5)`
        );
        return {
          text: `${askLeast ? 'Least' : 'Most'} studied subjects (${timeFilter?.label ?? 'all time'}): ${lines.join(', ')}.`,
          highlights: ordered.slice(0, 3).map(([sub, st]) => `${sub}: ${formatHoursMinutes(st.mins)}`),
          suggestions: [`Compare ${sorted[0][0]} vs ${sorted[sorted.length - 1][0]}`, 'Which subject is my weakest?'],
          nextContext: { lastIntent: 'rankings', lastSubject: ordered[0][0] },
        };
      }

      case 'weakest': {
        const weakest = getWeakestSubject(sessions);
        if (!weakest) return { text: 'No sessions logged yet to identify a weakest subject.' };
        const topicPart = weakest.weakestTopic ? ` on topic "${weakest.weakestTopic}"` : '';
        return {
          text: `Your weakest subject right now is ${weakest.subject}, with a lowest recorded confidence of ${weakest.lowestConfidence}/5${topicPart} and an average confidence of ${weakest.avgConfidence}/5 across ${weakest.sessionCount} session${weakest.sessionCount === 1 ? '' : 's'}.`,
          highlights: [
            `Weakest: ${weakest.subject}`,
            `Lowest: ${weakest.lowestConfidence}/5`,
            ...(weakest.weakestTopic ? [`Topic: ${weakest.weakestTopic}`] : []),
          ],
          action: {
            label: `Log ${weakest.subject}`,
            type: 'log_subject',
            subject: weakest.subject,
            topic: weakest.weakestTopic,
          },
          suggestions: [`How much did I study ${weakest.subject}?`, 'Plan a 45 min session', 'Audit my confidence'],
          nextContext: { lastIntent: 'weakest', lastSubject: weakest.subject, lastTopic: weakest.weakestTopic },
        };
      }

      case 'strongest': {
        const strongest = getStrongestSubject(sessions);
        if (!strongest) return { text: 'Log a few sessions first so I can calculate your strongest subject.' };
        return {
          text: `Your strongest subject is ${strongest.subject}, averaging ${strongest.avgConfidence}/5 confidence across ${strongest.sessionCount} session${strongest.sessionCount === 1 ? '' : 's'} (${formatHoursMinutes(strongest.totalMinutes)} total).`,
          highlights: [
            `Strongest: ${strongest.subject}`,
            `Avg: ${strongest.avgConfidence}/5`,
            `Total: ${formatHoursMinutes(strongest.totalMinutes)}`,
          ],
          suggestions: ['Which subject is my weakest?', 'Rank my subjects'],
          nextContext: { lastIntent: 'strongest', lastSubject: strongest.subject },
        };
      }

      case 'confidenceAudit': {
        const shaky = sortSessionsNewestFirst(sessions.filter((s) => s.confidence <= 2)).slice(0, 4);
        const mastered = sortSessionsNewestFirst(sessions.filter((s) => s.confidence === 5)).slice(0, 3);
        const avgAll = Number(
          (sessions.reduce((sum, s) => sum + s.confidence, 0) / sessions.length).toFixed(2)
        );
        const shakyText = shaky.length
          ? `Needs review (<=2/5): ${shaky.map((s) => `${s.subject}${s.topic ? ` · ${s.topic}` : ''}`).join(', ')}.`
          : 'Great news — you have zero sessions rated 2/5 or below!';
        const masteredText = mastered.length
          ? ` Mastered (5/5): ${mastered.map((s) => `${s.subject}${s.topic ? ` · ${s.topic}` : ''}`).join(', ')}.`
          : '';
        return {
          text: `Overall average confidence is ${avgAll}/5. ${shakyText}${masteredText}`,
          highlights: [`Avg confidence: ${avgAll}/5`, `Low-confidence logs: ${shaky.length}`],
          action: shaky[0]
            ? { label: `Revise ${shaky[0].subject}`, type: 'log_subject', subject: shaky[0].subject, topic: shaky[0].topic }
            : undefined,
          suggestions: ['Plan a 45 min session', 'Which subject is my weakest?'],
          nextContext: { lastIntent: 'confidenceAudit', lastSubject: shaky[0]?.subject },
        };
      }

      case 'goal': {
        const weekMin = getRollingWindowMinutes(sessions, 7, todayStr);
        const goal = settings.weeklyGoalHours;
        const goalMins = Math.round(goal * 60);
        const pct = goalMins > 0 ? Math.min(100, Math.round((weekMin / goalMins) * 100)) : 0;
        const remainingMins = Math.max(0, goalMins - weekMin);
        const suggestedDaily = Math.ceil(remainingMins / 7);

        if (remainingMins > 0) {
          return {
            text: `In the last 7 calendar days you've studied ${formatHoursMinutes(weekMin)} out of your ${formatHoursValueAsHm(goal)} weekly goal (${pct}%). You have ${formatHoursMinutes(remainingMins)} left (~${formatHoursMinutes(suggestedDaily)}/day over a week).`,
            highlights: [
              `Logged: ${formatHoursMinutes(weekMin)}`,
              `Goal: ${formatHoursValueAsHm(goal)}`,
              `Left: ${formatHoursMinutes(remainingMins)}`,
            ],
            action: { label: 'Start Focus Timer', type: 'start_focus' },
            suggestions: ['Plan a 60 min session', 'What should I study today?'],
            nextContext: { lastIntent: 'goal' },
          };
        }
        return {
          text: `Yes — you've hit your weekly goal! You logged ${formatHoursMinutes(weekMin)} over the last 7 days against your ${formatHoursValueAsHm(goal)} target.`,
          highlights: [`Logged: ${formatHoursMinutes(weekMin)}`, 'Goal complete'],
          nextContext: { lastIntent: 'goal' },
        };
      }

      case 'neglected': {
        const neglected = getNeglectedSubjects(sessions, settings.neglectThresholdDays, todayStr);
        if (neglected.length === 0) {
          return {
            text: `Great coverage — every logged subject has been studied within your ${settings.neglectThresholdDays}-day threshold.`,
            nextContext: { lastIntent: 'neglected' },
          };
        }
        const list = neglected
          .map((n) => `${n.subject} (${n.daysSince} ${n.daysSince === 1 ? 'day' : 'days'} ago)`)
          .join(', ');
        return {
          text: `${neglected.length} subject${neglected.length === 1 ? ' needs' : 's need'} revision (threshold: ${settings.neglectThresholdDays}d): ${list}.`,
          highlights: neglected.map((n) => `${n.subject}: ${n.daysSince}d ago`),
          action: { label: `Log ${neglected[0].subject}`, type: 'log_subject', subject: neglected[0].subject },
          suggestions: [`How much did I study ${neglected[0].subject}?`, 'Plan a 45 min session'],
          nextContext: { lastIntent: 'neglected', lastSubject: neglected[0].subject },
        };
      }

      case 'streak': {
        const streak = getStudyStreak(sessions, todayStr, checkInDates);
        const todayNote = streak.studiedToday
          ? `You've already logged ${formatHoursMinutes(streak.todayMinutes)} today.`
          : streak.checkedInToday
            ? 'Your daily fire icon is lit from opening Study Sprint today — add a study block to log minutes too.'
            : 'Log a session before midnight to keep your streak burning.';
        return {
          text: `Your current streak is ${streak.currentStreak} day${streak.currentStreak === 1 ? '' : 's'} (personal best: ${streak.bestStreak} days). ${todayNote}`,
          highlights: [`Current: ${streak.currentStreak}d`, `Best: ${streak.bestStreak}d`],
          action: !streak.studiedToday ? { label: 'Start Focus Timer', type: 'start_focus' } : undefined,
          nextContext: { lastIntent: 'streak' },
        };
      }

      case 'exams': {
        const paces = getExamPaceList(exams, sessions, todayStr).filter((p) => p.daysRemaining >= 0);
        if (paces.length === 0) {
          return {
            text: 'You have no upcoming exams scheduled. Add exams in the Exams view to calculate daily revision pace automatically.',
            nextContext: { lastIntent: 'exams' },
          };
        }
        const summary = paces
          .map((p) => {
            if (p.exam.targetHours && p.remainingHours > 0 && p.daysRemaining > 0) {
              return `${p.exam.title} (${p.exam.subject}) in ${p.daysRemaining}d — ${formatHoursMinutes(Math.round(p.remainingHours * 60))} left (~${formatHoursMinutes(p.dailyMinutesRequired)}/day)`;
            }
            return `${p.exam.title} (${p.exam.subject}) in ${p.daysRemaining}d`;
          })
          .join('; ');
        return {
          text: `Upcoming exam pace: ${summary}.`,
          highlights: paces.slice(0, 3).map((p) =>
            p.dailyMinutesRequired > 0
              ? `${p.exam.title}: ${formatHoursMinutes(p.dailyMinutesRequired)}/day`
              : `${p.exam.title}: ${p.daysRemaining}d left`
          ),
          action: { label: `Log ${paces[0].exam.subject}`, type: 'log_subject', subject: paces[0].exam.subject },
          suggestions: [`How am I doing in ${paces[0].exam.subject}?`, 'Plan a 60 min session'],
          nextContext: { lastIntent: 'exams', lastSubject: paces[0].exam.subject },
        };
      }

      case 'habits': {
        const bucketStats = new Map<string, { mins: number; confSum: number; count: number }>();
        const weekdayMins = new Map<string, number>();

        for (const s of sessions) {
          const bucket = getTimeBucketLabel(s.startTime);
          const cur = bucketStats.get(bucket) ?? { mins: 0, confSum: 0, count: 0 };
          cur.mins += s.minutes;
          cur.confSum += s.confidence;
          cur.count += 1;
          bucketStats.set(bucket, cur);

          const wd = formatWeekdayShort(s.date);
          weekdayMins.set(wd, (weekdayMins.get(wd) ?? 0) + s.minutes);
        }

        const bestBucket = Array.from(bucketStats.entries()).sort((a, b) => b[1].mins - a[1].mins)[0];
        const bestDay = Array.from(weekdayMins.entries()).sort((a, b) => b[1] - a[1])[0];
        const avgSessionMin = Math.round(
          sessions.reduce((sum, s) => sum + s.minutes, 0) / sessions.length
        );
        const bestBucketAvgConf = bestBucket
          ? Number((bestBucket[1].confSum / bestBucket[1].count).toFixed(1))
          : 0;

        return {
          text: `You study most consistently in the ${bestBucket[0]} (${formatHoursMinutes(bestBucket[1].mins)} across ${bestBucket[1].count} sessions, avg confidence ${bestBucketAvgConf}/5). Your peak day of the week is ${bestDay[0]} (${formatHoursMinutes(bestDay[1])} total), and your average session lasts ${formatHoursMinutes(avgSessionMin)}.`,
          highlights: [
            `Peak: ${bestBucket[0]}`,
            `Top day: ${bestDay[0]}`,
            `Avg block: ${formatHoursMinutes(avgSessionMin)}`,
          ],
          suggestions: ['How many sessions have I logged?', 'Give me a weekly summary'],
          nextContext: { lastIntent: 'habits' },
        };
      }

      case 'sessionStats': {
        const totalMin = sessions.reduce((sum, s) => sum + s.minutes, 0);
        const avgMin = Math.round(totalMin / sessions.length);
        const longest = [...sessions].sort((a, b) => b.minutes - a.minutes)[0];
        const shortest = [...sessions].sort((a, b) => a.minutes - b.minutes)[0];
        const weekAvgPerDay = Math.round(getRollingWindowMinutes(sessions, 7, todayStr) / 7);

        return {
          text: `You've completed ${sessions.length} study session${sessions.length === 1 ? '' : 's'} totaling ${formatHoursMinutes(totalMin)}. Your average block is ${formatHoursMinutes(avgMin)}, your longest was ${formatHoursMinutes(longest.minutes)} (${longest.subject} on ${longest.date}), shortest was ${formatHoursMinutes(shortest.minutes)}, and your 7-day daily average is ${formatHoursMinutes(weekAvgPerDay)}/day.`,
          highlights: [
            `Sessions: ${sessions.length}`,
            `Avg: ${formatHoursMinutes(avgMin)}`,
            `Longest: ${formatHoursMinutes(longest.minutes)}`,
          ],
          nextContext: { lastIntent: 'sessionStats' },
        };
      }

      case 'recap': {
        if (timeFilter && (timeFilter.kind === 'today' || timeFilter.kind === 'yesterday' || timeFilter.kind === 'specific_date')) {
          const list = sortSessionsNewestFirst(sessions.filter((s) => s.date === timeFilter.dateStr));
          if (list.length === 0) {
            return {
              text: `You have no study sessions logged for ${timeFilter.label} (${timeFilter.dateStr}).`,
              action: timeFilter.kind === 'today' ? { label: 'Start Focus Timer', type: 'start_focus' } : undefined,
              nextContext: { lastIntent: 'recap' },
            };
          }
          const total = list.reduce((sum, s) => sum + s.minutes, 0);
          const details = list
            .map((s) => `${s.subject}${s.topic ? ` (${s.topic})` : ''} for ${formatHoursMinutes(s.minutes)}`)
            .join(', ');
          return {
            text: `On ${timeFilter.label} (${timeFilter.dateStr}) you studied ${formatHoursMinutes(total)} across ${list.length} session${list.length === 1 ? '' : 's'}: ${details}.`,
            highlights: [`Total: ${formatHoursMinutes(total)}`, `Sessions: ${list.length}`],
            nextContext: { lastIntent: 'recap', lastSubject: list[0].subject },
          };
        }

        const recent = sortSessionsNewestFirst(sessions).slice(0, 3);
        const lines = recent.map(
          (s) => `${s.date} · ${s.subject}${s.topic ? ` (${s.topic})` : ''} — ${formatHoursMinutes(s.minutes)} at ${formatTime12h(s.startTime)}`
        );
        return {
          text: `Your latest sessions: ${lines.join('; ')}.`,
          highlights: recent.map((s) => `${s.subject}: ${formatHoursMinutes(s.minutes)}`),
          nextContext: { lastIntent: 'recap', lastSubject: recent[0]?.subject },
        };
      }

      case 'summary': {
        const weekMin = getRollingWindowMinutes(sessions, 7, todayStr);
        const goalMins = Math.round(settings.weeklyGoalHours * 60);
        const pct = goalMins > 0 ? Math.min(100, Math.round((weekMin / goalMins) * 100)) : 0;
        const weakest = getWeakestSubject(sessions);
        const strongest = getStrongestSubject(sessions);
        const streak = getStudyStreak(sessions, todayStr, checkInDates);
        const nextExam = getExamPaceList(exams, sessions, todayStr).find((e) => e.daysRemaining >= 0);

        return {
          text: `Weekly Digest: You've studied ${formatHoursMinutes(weekMin)} of your ${formatHoursValueAsHm(settings.weeklyGoalHours)} goal (${pct}%) on a ${streak.currentStreak}-day streak.${strongest ? ` Strongest: ${strongest.subject} (${strongest.avgConfidence}/5).` : ''}${weakest ? ` Focus next on ${weakest.subject}${weakest.weakestTopic ? ` (${weakest.weakestTopic})` : ''}.` : ''}${nextExam ? ` Next exam: ${nextExam.exam.title} in ${nextExam.daysRemaining}d.` : ''}`,
          highlights: [
            `Week: ${formatHoursMinutes(weekMin)} (${pct}%)`,
            `Streak: ${streak.currentStreak}d`,
            ...(weakest ? [`Focus: ${weakest.subject}`] : []),
          ],
          suggestions: ['Plan a 45 min session', 'Rank my subjects', 'When am I most productive?'],
          nextContext: { lastIntent: 'summary', lastSubject: weakest?.subject },
        };
      }

      case 'coaching': {
        const top = computeRevisionPriorities(sessions, exams, todayStr)[0];
        const isRoast = normalized.includes('roast');
        if (isRoast) {
          const neglected = getNeglectedSubjects(sessions, settings.neglectThresholdDays, todayStr);
          const weekMin = getRollingWindowMinutes(sessions, 7, todayStr);
          return {
            text: `Friendly reality check: ${formatHoursMinutes(weekMin)} logged this week${neglected.length ? ` while ${neglected[0].subject} has been collecting dust for ${neglected[0].daysSince} days` : ''}. One 25-minute Strict Lock focus block on ${top?.subject ?? 'your top subject'} flips the script right now.`,
            highlights: ['Zero excuses', '25m Strict Lock'],
            action: { label: 'Start Focus Timer', type: 'start_focus' },
            nextContext: { lastIntent: 'coaching', lastSubject: top?.subject },
          };
        }
        return {
          text: `Shrink the starting friction: open the Focus Timer with Strict Lock ON for just 15–25 minutes${top ? ` on ${top.subject}${top.weakestTopic ? ` (${top.weakestTopic})` : ''}` : ''}, put other tabs away, and finish by recalling 3 key points without looking at your notes.`,
          highlights: ['15–25m micro-sprint', 'Active recall', 'Strict Lock guard'],
          action: { label: 'Launch Focus Timer', type: 'start_focus' },
          nextContext: { lastIntent: 'coaching', lastSubject: top?.subject },
        };
      }

      case 'totals': {
        if (timeFilter && timeFilter.kind === 'last_n_days' && timeFilter.days && ![7, 30].includes(timeFilter.days)) {
          const mins = getRollingWindowMinutes(sessions, timeFilter.days, todayStr);
          return {
            text: `Over the ${timeFilter.label}, you've studied ${formatHoursMinutes(mins)} (${mins} min) total.`,
            highlights: [`${timeFilter.label}: ${formatHoursMinutes(mins)}`],
            nextContext: { lastIntent: 'totals' },
          };
        }
        const m7 = getRollingWindowMinutes(sessions, 7, todayStr);
        const m30 = getRollingWindowMinutes(sessions, 30, todayStr);
        const mYear = getCurrentYearMinutes(sessions, todayStr);
        const mAll = sessions.reduce((sum, s) => sum + s.minutes, 0);
        return {
          text: `Study volume breakdown: ${formatHoursMinutes(m7)} in the last 7 days, ${formatHoursMinutes(m30)} in the last 30 days, ${formatHoursMinutes(mYear)} this calendar year, and ${formatHoursMinutes(mAll)} across ${sessions.length} total sessions.`,
          highlights: [
            `7-Day: ${formatHoursMinutes(m7)}`,
            `30-Day: ${formatHoursMinutes(m30)}`,
            `This Year: ${formatHoursMinutes(mYear)}`,
          ],
          suggestions: ['Rank my subjects', 'How many sessions have I logged?'],
          nextContext: { lastIntent: 'totals' },
        };
      }

      default: {
        const top = computeRevisionPriorities(sessions, exams, todayStr)[0];
        const weekText = formatHoursMinutes(getRollingWindowMinutes(sessions, 7, todayStr));
        return {
          text: `I didn't catch a specific metric there, but right now you've logged ${weekText} this week${top ? ` and ${top.subject} is your #1 priority` : ''}. Try asking things like "Plan 45 mins", "Compare Maths vs Science", "Rank my subjects", "What did I study yesterday?", or "When am I most productive?".`,
          highlights: [`Week: ${weekText}`, ...(top ? [`#1 Focus: ${top.subject}`] : [])],
          suggestions: ['Plan a 45 min session', 'Rank my subjects', 'Give me a weekly summary'],
          nextContext: { lastIntent: 'fallback', lastSubject: top?.subject },
        };
      }
    }
  };

  const primary = buildReplyForIntent(topIntent);

  // Compound question support ("What is my weakest subject AND how much time left this week?")
  if (secondIntent && secondIntent !== topIntent && topIntent !== 'fallback') {
    const secondary = buildReplyForIntent(secondIntent);
    return {
      text: `${primary.text}\n\n${secondary.text}`,
      highlights: [...(primary.highlights ?? []).slice(0, 2), ...(secondary.highlights ?? []).slice(0, 2)],
      action: primary.action ?? secondary.action,
      suggestions: primary.suggestions ?? secondary.suggestions,
      nextContext: primary.nextContext ?? secondary.nextContext,
    };
  }

  return primary;
}
