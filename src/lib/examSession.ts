import { getLocalDateKey } from './progressManager';

export const EXAM_SESSION_PREFIX = 'cs_exam_session_';

export interface StoredExamSession {
  userAnswers: Record<string, string>;
  visitedIds: string[];
  flaggedIds?: string[];
  selfGrades?: Record<string, 'correct' | 'review'>;
  currentIndex: number;
  timeLeft: number | null;
  endsAt?: number | null;
  isDisclaimerAccepted: boolean;
  isFinished: boolean;
  isReviewMode: boolean;
  isPaused?: boolean;
  savedAt?: number;
  totalCount?: number;
  quizScore: { correct: number; total: number; writtenCount?: number };
  lastEarnedXp?: number | null;
}

export interface SavedSessionSummary {
  answeredCount: number;
  totalCount: number | null;
  timeLeft: number | null;
  isPaused: boolean;
  savedAt: number | null;
}

export function getExamIdentifier(examKey: string): string {
  return examKey === 'Daily Challenge' ? `Daily Challenge:${getLocalDateKey()}` : examKey;
}

export function getExamSessionKey(examKey: string): string {
  return `${EXAM_SESSION_PREFIX}${getExamIdentifier(examKey)}`;
}

export function getRemainingSecondsFromSession(
  session: StoredExamSession,
  nowMs: number = Date.now(),
): number | null {
  if (session.isPaused || session.isFinished || session.isReviewMode || !session.endsAt) {
    return session.timeLeft ?? null;
  }
  return Math.max(0, Math.ceil((session.endsAt - nowMs) / 1000));
}

export function loadExamSession(examKey: string): StoredExamSession | null {
  if (typeof window === 'undefined') return null;
  const key = getExamSessionKey(examKey);

  try {
    const rawLocal = window.localStorage.getItem(key);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as StoredExamSession;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    /* ignore corrupt localStorage entry */
  }

  // One-time migration fallback from legacy sessionStorage
  try {
    const rawSession = window.sessionStorage.getItem(key);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as StoredExamSession;
      if (parsed && typeof parsed === 'object') {
        window.localStorage.setItem(key, rawSession);
        window.sessionStorage.removeItem(key);
        return parsed;
      }
    }
  } catch {
    /* ignore corrupt sessionStorage entry */
  }

  return null;
}

export function saveExamSession(examKey: string, session: StoredExamSession): void {
  if (typeof window === 'undefined') return;
  const key = getExamSessionKey(examKey);
  try {
    window.localStorage.setItem(key, JSON.stringify(session));
    window.sessionStorage.removeItem(key);
  } catch {
    /* ignore quota/storage errors */
  }
}

export function clearExamSession(examKey: string): void {
  if (typeof window === 'undefined') return;
  const key = getExamSessionKey(examKey);
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function clearAllExamSessions(): void {
  if (typeof window === 'undefined') return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      Object.keys(storage).forEach(key => {
        if (key.startsWith(EXAM_SESSION_PREFIX)) {
          storage.removeItem(key);
        }
      });
    } catch {
      /* ignore */
    }
  }
}

export function readSavedExamSummaries(
  examKeys: string[],
  nowMs: number = Date.now(),
): Record<string, SavedSessionSummary> {
  if (typeof window === 'undefined') return {};
  const map: Record<string, SavedSessionSummary> = {};
  for (const key of examKeys) {
    const parsed = loadExamSession(key);
    if (!parsed) continue;
    if (parsed.isDisclaimerAccepted && !parsed.isFinished && !parsed.isReviewMode) {
      map[key] = {
        answeredCount: Object.values(parsed.userAnswers || {}).filter(v => v.trim().length > 0)
          .length,
        totalCount: typeof parsed.totalCount === 'number' ? parsed.totalCount : null,
        timeLeft: getRemainingSecondsFromSession(parsed, nowMs),
        isPaused: Boolean(parsed.isPaused),
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : null,
      };
    }
  }
  return map;
}
