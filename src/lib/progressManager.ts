import {
  getRemoteProgress,
  saveRemoteProgress,
  deleteRemoteProgress,
  mergeProgress,
} from './supabaseProgress';
import {
  XP_CORRECT_ANSWER,
  XP_NOTE_COMPLETED,
  XP_BYTE_COMPLETED,
  XP_EXAM_COMPLETED,
  XP_PERFECT_SCORE_BONUS,
  SYNC_DEBOUNCE_MS,
  ACCURACY_WEIGHT,
} from './constants/game';
import { isSupabaseConfigured } from './supabaseClient';

/** User progress state persisted to localStorage. */
export interface ProgressState {
  answeredQuestions: Record<string, boolean>;
  correctAnswers: Record<string, boolean>;
  xp: number;
  streak: number;
  accuracyByTopic: Record<string, number>;
  lastActiveDate: string;
  lastTopic: string;
  completedNotes: Record<string, boolean>;
  completedBytes: Record<string, boolean>;
  completedExams?: Record<string, boolean>;
}

const STORAGE_KEY = 'cs_exam_prep_progress';
const OWNER_KEY = 'cs_exam_prep_progress_owner';
export const PROGRESS_UPDATED_EVENT = 'cs-prep-progress-updated';

function createDefaultState(): ProgressState {
  return {
    answeredQuestions: {},
    correctAnswers: {},
    xp: 0,
    streak: 0,
    accuracyByTopic: {},
    lastActiveDate: '',
    lastTopic: '',
    completedNotes: {},
    completedBytes: {},
    completedExams: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidProgress(data: unknown): data is ProgressState {
  if (!isPlainObject(data)) return false;
  return (
    isPlainObject(data.answeredQuestions) &&
    isPlainObject(data.correctAnswers) &&
    typeof data.xp === 'number' &&
    Number.isFinite(data.xp) &&
    typeof data.streak === 'number' &&
    Number.isFinite(data.streak) &&
    isPlainObject(data.accuracyByTopic) &&
    isPlainObject(data.completedNotes) &&
    (data.completedBytes === undefined || isPlainObject(data.completedBytes)) &&
    (data.completedExams === undefined || isPlainObject(data.completedExams))
  );
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function notifyProgressUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT));
  }
}

/** Load progress state from localStorage (returns a fresh deep copy). */
export function getProgress(): ProgressState {
  if (typeof window === 'undefined') return createDefaultState();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();

    const parsed: unknown = JSON.parse(raw);
    if (!isValidProgress(parsed)) {
      console.warn('Corrupted progress data, resetting...');
      localStorage.removeItem(STORAGE_KEY);
      return createDefaultState();
    }

    return {
      answeredQuestions: { ...parsed.answeredQuestions },
      correctAnswers: { ...parsed.correctAnswers },
      xp: parsed.xp,
      streak: parsed.streak,
      accuracyByTopic: { ...parsed.accuracyByTopic },
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '',
      lastTopic: typeof parsed.lastTopic === 'string' ? parsed.lastTopic : '',
      completedNotes: { ...parsed.completedNotes },
      completedBytes: parsed.completedBytes ? { ...parsed.completedBytes } : {},
      completedExams: parsed.completedExams ? { ...parsed.completedExams } : {},
    };
  } catch {
    console.warn('Failed to read progress, resetting...');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    return createDefaultState();
  }
}

/** Persist progress state to localStorage. */
export function saveProgress(state: ProgressState): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    notifyProgressUpdated();
  } catch (error) {
    console.error('Failed to save progress:', error);
  }
}

function updateStreak(state: ProgressState, topic: string, now = new Date()): void {
  const today = getLocalDateKey(now);
  if (state.lastActiveDate === today) {
    if (state.streak < 1) state.streak = 1;
    state.lastTopic = topic;
    return;
  }

  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  const yesterday = getLocalDateKey(yesterdayDate);

  if (state.lastActiveDate === yesterday) {
    state.streak = Math.max(1, state.streak + 1);
  } else {
    state.streak = 1;
  }

  state.lastActiveDate = today;
  state.lastTopic = topic;
}

function applyQuestionAttempt(
  state: ProgressState,
  questionId: string,
  isCorrect: boolean,
  topic: string,
): void {
  const alreadyCorrect = Boolean(state.correctAnswers[questionId]);

  state.answeredQuestions[questionId] = true;
  if (isCorrect) {
    state.correctAnswers[questionId] = true;
    if (!alreadyCorrect) {
      state.xp += XP_CORRECT_ANSWER;
    }
  } else if (!alreadyCorrect) {
    state.correctAnswers[questionId] = false;
  }

  updateStreak(state, topic);
}

function applyTopicAccuracy(state: ProgressState, topic: string, isCorrect: boolean): void {
  const existing = state.accuracyByTopic[topic];
  if (existing === undefined) {
    state.accuracyByTopic[topic] = isCorrect ? 100 : 0;
  } else {
    state.accuracyByTopic[topic] = Math.round(
      existing * (1 - ACCURACY_WEIGHT) + (isCorrect ? 100 : 0) * ACCURACY_WEIGHT,
    );
  }
}

/** Record an answer and update XP/streak (prevents duplicate XP farming). */
export function recordAnswer(
  questionId: string,
  isCorrect: boolean,
  topic: string,
): ProgressState {
  const state = getProgress();
  applyQuestionAttempt(state, questionId, isCorrect, topic);
  saveProgress(state);
  return state;
}

/** Atomically record a practice/byte question answer AND topic EMA in one write. */
export function recordQuestionAttempt(
  questionId: string,
  isCorrect: boolean,
  topic: string,
): ProgressState {
  const state = getProgress();
  applyQuestionAttempt(state, questionId, isCorrect, topic);
  applyTopicAccuracy(state, topic, isCorrect);
  saveProgress(state);
  return state;
}

/** Atomically record all answered exam questions + completion bonus on exam submit. */
export function recordExamSubmission(
  entries: Array<{ id: string; isCorrect: boolean; topic: string }>,
  correctCount: number,
  totalQuestions: number,
  examKey?: string,
): ProgressState {
  const state = getProgress();
  for (const entry of entries) {
    applyQuestionAttempt(state, entry.id, entry.isCorrect, entry.topic);
    applyTopicAccuracy(state, entry.topic, entry.isCorrect);
  }
  if (totalQuestions > 0 && entries.length > 0) {
    const completedExams = state.completedExams || {};
    const completionAwarded = examKey ? Boolean(completedExams[examKey]) : false;
    const perfectKey = examKey ? `perfect:${examKey}` : undefined;
    const perfectAwarded = perfectKey ? Boolean(completedExams[perfectKey]) : false;

    if (!completionAwarded) {
      state.xp += XP_EXAM_COMPLETED;
      if (examKey) completedExams[examKey] = true;
    }
    if (correctCount === totalQuestions && !perfectAwarded) {
      state.xp += XP_PERFECT_SCORE_BONUS;
      if (perfectKey) completedExams[perfectKey] = true;
    }
    state.completedExams = completedExams;
    updateStreak(state, state.lastTopic || 'Exit Exam');
  }
  saveProgress(state);
  return state;
}

/** Mark a note as completed and award XP. */
export function recordNoteCompleted(noteId: string): void {
  const state = getProgress();
  if (!state.completedNotes[noteId]) {
    state.completedNotes[noteId] = true;
    state.xp += XP_NOTE_COMPLETED;
    updateStreak(state, state.lastTopic || 'Notes');
    saveProgress(state);
  }
}

/** Mark a byte as completed and award XP. */
export function recordByteCompleted(byteId: string): void {
  const state = getProgress();
  if (!state.completedBytes[byteId]) {
    state.completedBytes[byteId] = true;
    state.xp += XP_BYTE_COMPLETED;
    updateStreak(state, state.lastTopic || 'Bytes');
    saveProgress(state);
  }
}

/** Record exam completion and award XP (guarded against empty exams). */
export function recordExamCompleted(correct: number, total: number): void {
  if (total <= 0) return;
  const state = getProgress();
  state.xp += XP_EXAM_COMPLETED;
  if (correct === total) {
    state.xp += XP_PERFECT_SCORE_BONUS;
  }
  updateStreak(state, state.lastTopic || 'Exit Exam');
  saveProgress(state);
}

/** Clear all locally stored progress and cancel any pending remote sync timer. */
export function resetProgress(): void {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  pendingResyncUserId = null;

  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(OWNER_KEY);
    notifyProgressUpdated();
  } catch {
    /* ignore */
  }
}

// Theme persistence
const THEME_KEY = 'cs_exam_prep_theme';

/** Get the current theme from localStorage. */
export function getTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  try {
    return (localStorage.getItem(THEME_KEY) as 'dark' | 'light') || 'dark';
  } catch {
    return 'dark';
  }
}

/** Persist the theme preference to localStorage. */
export function setTheme(theme: 'dark' | 'light'): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

// ============================================================
// Supabase Sync Layer
// ============================================================

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let isSyncing = false;
let pendingResyncUserId: string | null = null;

type SyncCallback = (status: 'syncing' | 'synced' | 'error') => void;
let syncStatusCallback: SyncCallback | null = null;

/** Register a callback for sync status updates. */
export function onSyncStatus(cb: SyncCallback | null) {
  syncStatusCallback = cb;
}

async function flushRemoteSync(userId: string): Promise<void> {
  if (isSyncing) {
    pendingResyncUserId = userId;
    return;
  }

  if (!isSupabaseConfigured()) {
    syncStatusCallback?.('error');
    return;
  }

  isSyncing = true;
  syncStatusCallback?.('syncing');

  try {
    const localProgress = getProgress();
    const success = await saveRemoteProgress(userId, localProgress);
    syncStatusCallback?.(success ? 'synced' : 'error');
  } catch (err) {
    console.error('Sync failed:', err);
    syncStatusCallback?.('error');
  } finally {
    isSyncing = false;
    if (pendingResyncUserId) {
      const nextUser = pendingResyncUserId;
      pendingResyncUserId = null;
      void flushRemoteSync(nextUser);
    }
  }
}

/**
 * Debounced save to Supabase (2 second delay).
 */
export function syncProgressToRemote(userId: string): void {
  if (!isSupabaseConfigured()) return;
  if (syncTimer) clearTimeout(syncTimer);

  syncTimer = setTimeout(() => {
    void flushRemoteSync(userId);
  }, SYNC_DEBOUNCE_MS);
}

/**
 * Full sync on login: fetch remote -> merge with local -> save both.
 * Never reports 'synced' when Supabase is unreachable or paused.
 */
export async function syncOnLogin(userId: string): Promise<ProgressState> {
  if (!isSupabaseConfigured()) {
    syncStatusCallback?.('error');
    return getProgress();
  }

  syncStatusCallback?.('syncing');

  try {
    // Isolate local progress per authenticated user so switching accounts never merges another user's data
    if (typeof window !== 'undefined') {
      try {
        const owner = localStorage.getItem(OWNER_KEY);
        if (owner && owner !== 'guest' && owner !== userId) {
          localStorage.removeItem(STORAGE_KEY);
        }
        localStorage.setItem(OWNER_KEY, userId);
      } catch {
        /* ignore storage errors */
      }
    }

    const local = getProgress();
    const remoteResult = await getRemoteProgress(userId);

    if (remoteResult.status === 'error') {
      syncStatusCallback?.('error');
      return local;
    }

    if (remoteResult.status === 'not_found') {
      const saved = await saveRemoteProgress(userId, local);
      syncStatusCallback?.(saved ? 'synced' : 'error');
      return local;
    }

    const merged = mergeProgress(local, remoteResult.progress);
    saveProgress(merged);
    const saved = await saveRemoteProgress(userId, merged);
    syncStatusCallback?.(saved ? 'synced' : 'error');
    return merged;
  } catch (err) {
    console.error('Sync on login failed:', err);
    syncStatusCallback?.('error');
    return getProgress();
  }
}

/**
 * Reset remote progress (called when user resets progress while logged in).
 */
export async function resetRemoteProgress(userId: string): Promise<boolean> {
  return deleteRemoteProgress(userId);
}
