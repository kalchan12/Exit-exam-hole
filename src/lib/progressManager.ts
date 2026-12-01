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
}

const STORAGE_KEY = 'cs_exam_prep_progress';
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
    (data.completedBytes === undefined || isPlainObject(data.completedBytes))
  );
}

function getLocalDateKey(date = new Date()): string {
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

/** Record an answer and update XP/streak (prevents duplicate XP farming). */
export function recordAnswer(
  questionId: string,
  isCorrect: boolean,
  topic: string,
): ProgressState {
  const state = getProgress();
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
  saveProgress(state);
  return state;
}

/** Get total number of answered questions. */
export function getAnsweredCount(): number {
  const state = getProgress();
  return Object.keys(state.answeredQuestions).length;
}

/** Get total number of correct answers. */
export function getCorrectCount(): number {
  const state = getProgress();
  return Object.values(state.correctAnswers).filter(Boolean).length;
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

/** Get number of completed notes. */
export function getCompletedNotesCount(): number {
  const state = getProgress();
  return Object.keys(state.completedNotes || {}).length;
}

/** Get number of completed bytes. */
export function getCompletedBytesCount(): number {
  const state = getProgress();
  return Object.keys(state.completedBytes || {}).length;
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

/** Clear all locally stored progress. */
export function resetProgress(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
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
export async function resetRemoteProgress(userId: string): Promise<void> {
  await deleteRemoteProgress(userId);
}
