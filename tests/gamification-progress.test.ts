import { describe, expect, test, beforeEach } from 'bun:test';
import {
  getProgress,
  recordAnswer,
  recordQuestionAttempt,
  recordExamSubmission,
  recordExamCompleted,
  resetProgress,
} from '../src/lib/progressManager';
import {
  updateTopicAccuracy,
  getDailyChallenge,
  calculateTopicMastery,
  calculateOverallAccuracy,
  getWeakTopics,
  getLevel,
} from '../src/lib/gamification';
import { mergeProgress } from '../src/lib/supabaseProgress';

// Minimal localStorage & window polyfill for Bun test environment
const store = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, v);
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => {
    store.clear();
  },
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
};

(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: () => true,
  localStorage: mockStorage,
};
(globalThis as unknown as { localStorage: unknown }).localStorage = mockStorage;
(globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class {
  type: string;
  constructor(type: string) {
    this.type = type;
  }
};

describe('progressManager and gamification', () => {
  beforeEach(() => {
    store.clear();
    resetProgress();
  });

  test('starts Day-1 streak at 1 and prevents duplicate XP farming', () => {
    const first = recordAnswer('q1', true, 'OS');
    expect(first.streak).toBe(1);
    expect(first.xp).toBe(10);

    const repeat = recordAnswer('q1', true, 'OS');
    expect(repeat.xp).toBe(10);
  });

  test('rejects corrupted null nested objects in localStorage', () => {
    store.set(
      'cs_exam_prep_progress',
      JSON.stringify({
        answeredQuestions: null,
        correctAnswers: {},
        xp: 100,
        streak: 2,
        accuracyByTopic: {},
        completedNotes: {},
      }),
    );
    const state = getProgress();
    expect(state.xp).toBe(0);
    expect(state.answeredQuestions).toEqual({});
  });

  test('updateTopicAccuracy initializes each new topic independently', () => {
    recordAnswer('q1', true, 'Algorithms');
    updateTopicAccuracy('Algorithms', true);
    recordAnswer('q2', true, 'Networking');
    const acc = updateTopicAccuracy('Networking', true);
    expect(acc['Networking']).toBe(100);
  });

  test('recordExamCompleted ignores empty exams and getDailyChallenge handles 0', () => {
    recordExamCompleted(0, 0);
    expect(getProgress().xp).toBe(0);
    expect(getDailyChallenge(0)).toEqual([]);
    const d1 = getDailyChallenge(500, '2026-12-01');
    const d2 = getDailyChallenge(500, '2026-12-10');
    expect(d1).toHaveLength(5);
    expect(d1).not.toEqual(d2);
  });

  test('mergeProgress unions completedNotes and completedBytes and preserves true correctAnswers', () => {
    const local = {
      ...getProgress(),
      xp: 50,
      answeredQuestions: { q1: true, q2: true },
      correctAnswers: { q1: false, q2: true },
      completedNotes: { n1: true },
      completedBytes: { b1: true },
    };
    const remote = {
      ...getProgress(),
      xp: 80,
      answeredQuestions: { q1: true },
      correctAnswers: { q1: true },
      completedNotes: { n2: true },
      completedBytes: { b2: true },
    };
    const merged = mergeProgress(local, remote);
    expect(merged.xp).toBe(80);
    expect(merged.correctAnswers).toEqual({ q1: true, q2: true });
    expect(merged.completedNotes).toEqual({ n1: true, n2: true });
    expect(merged.completedBytes).toEqual({ b1: true, b2: true });
  });

  test('recordQuestionAttempt and recordExamSubmission update XP and accuracy atomically', () => {
    const afterPractice = recordQuestionAttempt('q1', true, 'Algorithms');
    expect(afterPractice.xp).toBe(10);
    expect(afterPractice.accuracyByTopic['Algorithms']).toBe(100);

    const afterExam = recordExamSubmission(
      [
        { id: 'q1', isCorrect: false, topic: 'Algorithms' },
        { id: 'q2', isCorrect: true, topic: 'OS' },
      ],
      1,
      2,
    );
    // q1 was already mastered true -> keeps correctAnswers['q1'] true and no duplicate XP
    // q2 adds +10 XP, exam adds +50 XP => 10 + 10 + 50 = 70 XP
    expect(afterExam.xp).toBe(70);
    expect(afterExam.correctAnswers['q1']).toBe(true);
    expect(afterExam.correctAnswers['q2']).toBe(true);
    expect(afterExam.accuracyByTopic['Algorithms']).toBe(70);
    expect(afterExam.accuracyByTopic['OS']).toBe(100);
  });

  test('gamification mastery, accuracy, weak topics, and levels compute accurately', () => {
    recordQuestionAttempt('q1', true, 'DB');
    recordQuestionAttempt('q2', false, 'OS');
    recordQuestionAttempt('q3', false, 'OS');
    const state = getProgress();

    expect(calculateOverallAccuracy(state)).toBe(33);
    expect(
      calculateTopicMastery('DB', state.answeredQuestions, state.correctAnswers, {
        q1: 'DB',
        q2: 'OS',
        q3: 'OS',
      }),
    ).toBe(100);
    expect(getWeakTopics(state.accuracyByTopic)).toEqual(['OS']);
    expect(getLevel(600)).toEqual({ level: 4, title: 'Practitioner', nextLevelXP: 1000, progress: 0 });
  });

  test('recordExamSubmission deduplicates exam completion and perfect-score XP per examKey', () => {
    const firstRun = recordExamSubmission(
      [
        { id: 'q1', isCorrect: true, topic: 'OS' },
        { id: 'q2', isCorrect: false, topic: 'OS' },
      ],
      1,
      2,
      'Exit Exam 2017',
    );
    // q1 (+10) + exam completion (+50) = 60
    expect(firstRun.xp).toBe(60);
    expect(firstRun.completedExams?.['Exit Exam 2017']).toBe(true);

    // Retake with 100% awards q2 (+10) and first-time perfect bonus (+100), NOT another +50 completion
    const secondRun = recordExamSubmission(
      [
        { id: 'q1', isCorrect: true, topic: 'OS' },
        { id: 'q2', isCorrect: true, topic: 'OS' },
      ],
      2,
      2,
      'Exit Exam 2017',
    );
    expect(secondRun.xp).toBe(170);

    // Third run with 100% awards 0 additional XP
    const thirdRun = recordExamSubmission(
      [
        { id: 'q1', isCorrect: true, topic: 'OS' },
        { id: 'q2', isCorrect: true, topic: 'OS' },
      ],
      2,
      2,
      'Exit Exam 2017',
    );
    expect(thirdRun.xp).toBe(170);
  });

  test('mergeProgress weights topic accuracy by answered counts and unions completedExams', () => {
    const remoteAnswered: Record<string, boolean> = {};
    for (let i = 1; i <= 99; i++) remoteAnswered[`r${i}`] = true;

    const local = {
      ...getProgress(),
      answeredQuestions: { l1: true },
      correctAnswers: { l1: false },
      accuracyByTopic: { OS: 0 },
      completedExams: { 'Exit Exam 2015': true },
    };
    const remote = {
      ...getProgress(),
      answeredQuestions: remoteAnswered,
      correctAnswers: {},
      accuracyByTopic: { OS: 80 },
      completedExams: { 'Exit Exam 2016': true },
    };

    const merged = mergeProgress(local, remote);
    expect(merged.accuracyByTopic['OS']).toBe(79);
    expect(merged.completedExams).toEqual({
      'Exit Exam 2015': true,
      'Exit Exam 2016': true,
    });
  });
});
