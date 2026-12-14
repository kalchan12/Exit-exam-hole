import { supabase, isSupabaseConfigured, withSupabaseTimeout } from './supabaseClient';
import type { ProgressState } from './progressManager';

interface RemoteProgressRow {
  id: string;
  user_id: string;
  xp: number;
  streak: number;
  answered: Record<string, boolean>;
  correct: Record<string, boolean>;
  accuracy: Record<string, number>;
  completed_notes?: Record<string, boolean>;
  completed_bytes?: Record<string, boolean>;
  completed_exams?: Record<string, boolean>;
  last_active_date: string;
  last_topic: string;
  updated_at: string;
}

export type RemoteProgressResult =
  | { status: 'ok'; progress: ProgressState }
  | { status: 'not_found' }
  | { status: 'error'; message: string };

export async function getRemoteProgress(userId: string): Promise<RemoteProgressResult> {
  if (!isSupabaseConfigured()) {
    return { status: 'error', message: 'Supabase is not configured' };
  }

  try {
    const { data, error } = await withSupabaseTimeout(
      supabase.from('user_progress').select('*').eq('user_id', userId).single(),
      4500,
    );

    if (error) {
      if (error.code === 'PGRST116') {
        return { status: 'not_found' };
      }
      return { status: 'error', message: error.message };
    }

    if (!data) {
      return { status: 'not_found' };
    }

    const row = data as RemoteProgressRow;
    return {
      status: 'ok',
      progress: {
        answeredQuestions: row.answered || {},
        correctAnswers: row.correct || {},
        xp: row.xp || 0,
        streak: row.streak || 0,
        accuracyByTopic: row.accuracy || {},
        lastActiveDate: row.last_active_date || '',
        lastTopic: row.last_topic || '',
        completedNotes: row.completed_notes || {},
        completedBytes: row.completed_bytes || {},
        completedExams: row.completed_exams || {},
      },
    };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Failed to fetch remote progress',
    };
  }
}

export async function saveRemoteProgress(
  userId: string,
  progress: ProgressState,
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  const basePayload = {
    user_id: userId,
    xp: progress.xp,
    streak: progress.streak,
    answered: progress.answeredQuestions,
    correct: progress.correctAnswers,
    accuracy: progress.accuracyByTopic,
    last_active_date: progress.lastActiveDate,
    last_topic: progress.lastTopic,
    updated_at: new Date().toISOString(),
  };

  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('user_progress').upsert(
        {
          ...basePayload,
          completed_notes: progress.completedNotes || {},
          completed_bytes: progress.completedBytes || {},
          completed_exams: progress.completedExams || {},
        },
        { onConflict: 'user_id' },
      ),
      5000,
    );

    if (error) {
      // Fallback if remote schema hasn't added completed_notes / completed_bytes yet
      const { error: retryError } = await withSupabaseTimeout(
        supabase.from('user_progress').upsert(basePayload, { onConflict: 'user_id' }),
        5000,
      );
      if (retryError) {
        console.error('Failed to save remote progress:', retryError.message);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.warn('Save remote progress timed out/failed:', err);
    return false;
  }
}

export async function deleteRemoteProgress(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await withSupabaseTimeout(
      supabase.from('user_progress').delete().eq('user_id', userId),
      5000,
    );
    if (error) {
      console.error('Failed to delete remote progress:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Smart merge: combine local and remote progress, keeping the best of both.
 */
export function mergeProgress(local: ProgressState, remote: ProgressState): ProgressState {
  const answeredQuestions: Record<string, boolean> = {
    ...remote.answeredQuestions,
    ...local.answeredQuestions,
  };

  const correctAnswers: Record<string, boolean> = {};
  const allCorrectKeys = new Set([
    ...Object.keys(remote.correctAnswers),
    ...Object.keys(local.correctAnswers),
  ]);
  for (const qId of allCorrectKeys) {
    correctAnswers[qId] = Boolean(remote.correctAnswers[qId] || local.correctAnswers[qId]);
  }

  const allTopics = new Set([
    ...Object.keys(local.accuracyByTopic),
    ...Object.keys(remote.accuracyByTopic),
  ]);
  const localWeight = Math.max(1, Object.keys(local.answeredQuestions).length);
  const remoteWeight = Math.max(1, Object.keys(remote.answeredQuestions).length);
  const accuracyByTopic: Record<string, number> = {};
  for (const topic of allTopics) {
    const localAcc = local.accuracyByTopic[topic];
    const remoteAcc = remote.accuracyByTopic[topic];
    if (localAcc !== undefined && remoteAcc !== undefined) {
      accuracyByTopic[topic] = Math.round(
        (localAcc * localWeight + remoteAcc * remoteWeight) / (localWeight + remoteWeight),
      );
    } else {
      accuracyByTopic[topic] = localAcc ?? remoteAcc;
    }
  }

  return {
    answeredQuestions,
    correctAnswers,
    xp: Math.max(local.xp, remote.xp),
    streak: Math.max(local.streak, remote.streak),
    accuracyByTopic,
    lastActiveDate:
      local.lastActiveDate > remote.lastActiveDate
        ? local.lastActiveDate
        : remote.lastActiveDate,
    lastTopic: local.lastTopic || remote.lastTopic,
    completedNotes: {
      ...(remote.completedNotes || {}),
      ...(local.completedNotes || {}),
    },
    completedBytes: {
      ...(remote.completedBytes || {}),
      ...(local.completedBytes || {}),
    },
    completedExams: {
      ...(remote.completedExams || {}),
      ...(local.completedExams || {}),
    },
  };
}
