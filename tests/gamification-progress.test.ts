import { describe, expect, test, beforeEach } from 'bun:test';
import {
  getProgress,
  recordAnswer,
  recordExamCompleted,
  resetProgress,
} from '../src/lib/progressManager';
import { updateTopicAccuracy, getDailyChallenge } from '../src/lib/gamification';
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

  test('mergeProgress unions completedNotes and completedBytes', () => {
    const local = {
      ...getProgress(),
      xp: 50,
      completedNotes: { n1: true },
      completedBytes: { b1: true },
    };
    const remote = {
      ...getProgress(),
      xp: 80,
      completedNotes: { n2: true },
      completedBytes: { b2: true },
    };
    const merged = mergeProgress(local, remote);
    expect(merged.xp).toBe(80);
    expect(merged.completedNotes).toEqual({ n1: true, n2: true });
    expect(merged.completedBytes).toEqual({ b1: true, b2: true });
  });
});
