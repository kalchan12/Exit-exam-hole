import { getProgress, saveProgress, ProgressState } from './progressManager';
import { ACCURACY_WEIGHT, DAILY_CHALLENGE_COUNT, LEVELS } from './constants/game';

/** Get the total XP from the progress state. */
export function calculateXP(state: ProgressState): number {
  return state.xp;
}

/** Get the current streak from the progress state. */
export function calculateStreak(state: ProgressState): number {
  return state.streak;
}

/** Calculate mastery percentage for a specific topic. */
export function calculateTopicMastery(
  topic: string,
  answeredQuestions: Record<string, boolean>,
  correctAnswers: Record<string, boolean>,
  allQuestionTopics: Record<string, string>,
): number {
  const topicQuestionIds = Object.keys(answeredQuestions).filter(
    id => allQuestionTopics[id] === topic,
  );

  if (topicQuestionIds.length === 0) return 0;

  const correct = topicQuestionIds.filter(id => correctAnswers[id]).length;
  return Math.round((correct / topicQuestionIds.length) * 100);
}

/** Calculate overall answer accuracy percentage. */
export function calculateOverallAccuracy(state: ProgressState): number {
  const total = Object.keys(state.answeredQuestions).length;
  if (total === 0) return 0;

  const correct = Object.values(state.correctAnswers).filter(Boolean).length;
  return Math.round((correct / total) * 100);
}

/** Get topics with accuracy below a threshold, sorted weakest first. */
export function getWeakTopics(
  accuracyByTopic: Record<string, number>,
  threshold: number = 50,
): string[] {
  return Object.entries(accuracyByTopic)
    .filter(([, accuracy]) => accuracy < threshold)
    .map(([topic]) => topic)
    .sort((a, b) => (accuracyByTopic[a] || 0) - (accuracyByTopic[b] || 0));
}

/** Update accuracy for a topic using exponential moving average (per-topic baseline). */
export function updateTopicAccuracy(
  topic: string,
  isCorrect: boolean,
): Record<string, number> {
  const state = getProgress();
  const existing = state.accuracyByTopic[topic];

  if (existing === undefined) {
    state.accuracyByTopic[topic] = isCorrect ? 100 : 0;
  } else {
    state.accuracyByTopic[topic] = Math.round(
      existing * (1 - ACCURACY_WEIGHT) + (isCorrect ? 100 : 0) * ACCURACY_WEIGHT,
    );
  }

  saveProgress(state);
  return state.accuracyByTopic;
}

/** Generate deterministic unique question indices for the daily challenge. */
export function getDailyChallenge(totalQuestions: number, dateStr?: string): number[] {
  if (totalQuestions <= 0) return [];

  const today = dateStr || new Date().toISOString().split('T')[0];
  let seed = 2166136261; // FNV-1a 32-bit offset basis
  for (let i = 0; i < today.length; i++) {
    seed ^= today.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }

  const targetCount = Math.min(DAILY_CHALLENGE_COUNT, totalQuestions);
  const picked = new Set<number>();

  while (picked.size < targetCount) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    picked.add(seed % totalQuestions);
  }

  return Array.from(picked);
}

/** Get level info (level, title, progress to next level) based on XP. */
export function getLevel(xp: number): {
  level: number;
  title: string;
  nextLevelXP: number;
  progress: number;
} {
  let currentLevel = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].min) {
      currentLevel = i;
      break;
    }
  }

  const nextLevel = LEVELS[currentLevel + 1];
  const currentMin = LEVELS[currentLevel].min;
  const nextMin = nextLevel ? nextLevel.min : currentMin;
  const progress =
    nextMin > currentMin
      ? Math.round(((xp - currentMin) / (nextMin - currentMin)) * 100)
      : 100;

  return {
    level: currentLevel + 1,
    title: LEVELS[currentLevel].title,
    nextLevelXP: nextMin,
    progress,
  };
}
