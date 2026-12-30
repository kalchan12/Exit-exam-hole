import { describe, expect, test, beforeEach } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import {
  isMicrocomputerSource,
  MICROCOMPUTER_EXAM_SOURCES,
  type Note,
  type Question,
} from '../src/lib/dataLoader';
import {
  getExamDurationSeconds,
  MICROCOMPUTER_CHAPTER_DURATION_SECONDS,
  EXAM_DURATION_SECONDS,
} from '../src/lib/constants/exam';
import {
  clearAllExamSessions,
  clearExamSession,
  getExamSessionKey,
  getRemainingSecondsFromSession,
  loadExamSession,
  readSavedExamSummaries,
  saveExamSession,
  type StoredExamSession,
} from '../src/lib/examSession';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  };
}

describe('Microcomputer & Interfacing dataset and exam prep', () => {
  test('microcomputer-questions.json has 230 complete questions with explanations', () => {
    const raw = fs.readFileSync(
      path.join(process.cwd(), 'public', 'data', 'microcomputer-questions.json'),
      'utf8',
    );
    const questions = JSON.parse(raw) as Question[];
    expect(questions).toHaveLength(230);

    const ids = new Set<string>();
    const counts = { mcq: 0, true_false: 0, define: 0 };
    for (const q of questions) {
      expect(q.id).toBeTruthy();
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.answer.trim().length).toBeGreaterThan(0);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
      expect(isMicrocomputerSource(q.source)).toBe(true);
      if (q.type === 'mcq') {
        counts.mcq++;
        expect(q.options.includes(q.answer)).toBe(true);
      } else if (q.type === 'true_false') {
        counts.true_false++;
        expect(q.options).toEqual(['True', 'False']);
        expect(q.options.includes(q.answer)).toBe(true);
      } else if (q.type === 'define') {
        counts.define++;
        expect(q.options).toEqual([]);
      } else {
        throw new Error(`Unexpected question type on ${q.id}: ${q.type}`);
      }
    }

    expect(counts).toEqual({ mcq: 150, true_false: 10, define: 70 });
  });

  test('notes.json contains all 7 expanded Microcomputer study notes', () => {
    const raw = fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'notes.json'), 'utf8');
    const notes = JSON.parse(raw) as Note[];
    const microNotes = notes.filter(n => n.course === 'Microcomputer & Interfacing');
    expect(microNotes).toHaveLength(7);
    for (const note of microNotes) {
      expect(note.body && note.body.length > 200).toBe(true);
      expect(note.key_points && note.key_points.length >= 3).toBe(true);
    }
  });

  test('Microcomputer sources stay distinct from Exit Exam sources and use expected durations', () => {
    expect(isMicrocomputerSource('Exit Exam 2017')).toBe(false);
    expect(isMicrocomputerSource('Microcomputer Ch. 1')).toBe(true);
    expect(isMicrocomputerSource('Microcomputer Final Exam')).toBe(true);
    expect(MICROCOMPUTER_EXAM_SOURCES).toHaveLength(7);
    expect(getExamDurationSeconds(30, 'Microcomputer Ch. 2')).toBe(
      MICROCOMPUTER_CHAPTER_DURATION_SECONDS,
    );
    expect(getExamDurationSeconds(50, 'Microcomputer Final Exam')).toBe(EXAM_DURATION_SECONDS);
  });
});

describe('examSession localStorage persistence and interruption recovery', () => {
  let local: ReturnType<typeof createMemoryStorage>;
  let session: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    local = createMemoryStorage();
    session = createMemoryStorage();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: local,
      sessionStorage: session,
    };
  });

  test('saves, loads, summarizes, and aborts active exam sessions', () => {
    const sample: StoredExamSession = {
      userAnswers: { 'micro-ch1-q01': 'D) A programmable chip', 'micro-ch1-q21': 'CPU on a chip' },
      visitedIds: ['micro-ch1-q01', 'micro-ch1-q02'],
      currentIndex: 1,
      timeLeft: 1800,
      endsAt: null,
      isDisclaimerAccepted: true,
      isFinished: false,
      isReviewMode: false,
      isPaused: true,
      savedAt: 1000,
      totalCount: 30,
      quizScore: { correct: 0, total: 0 },
    };

    saveExamSession('Microcomputer Ch. 1', sample);
    expect(loadExamSession('Microcomputer Ch. 1')?.currentIndex).toBe(1);

    const summaries = readSavedExamSummaries(['Microcomputer Ch. 1', 'Microcomputer Ch. 2']);
    expect(summaries['Microcomputer Ch. 1']).toEqual({
      answeredCount: 2,
      totalCount: 30,
      timeLeft: 1800,
      isPaused: true,
      savedAt: 1000,
    });
    expect(summaries['Microcomputer Ch. 2']).toBeUndefined();

    clearExamSession('Microcomputer Ch. 1');
    expect(loadExamSession('Microcomputer Ch. 1')).toBeNull();
  });

  test('migrates legacy sessionStorage exam sessions into localStorage', () => {
    const key = getExamSessionKey('Microcomputer Ch. 3');
    session.setItem(
      key,
      JSON.stringify({
        userAnswers: { 'micro-ch3-q01': 'A) Assembler' },
        visitedIds: ['micro-ch3-q01'],
        currentIndex: 0,
        timeLeft: 900,
        isDisclaimerAccepted: true,
        isFinished: false,
        isReviewMode: false,
        quizScore: { correct: 0, total: 0 },
      }),
    );

    const migrated = loadExamSession('Microcomputer Ch. 3');
    expect(migrated?.timeLeft).toBe(900);
    expect(local.getItem(key)).not.toBeNull();
    expect(session.getItem(key)).toBeNull();

    clearAllExamSessions();
    expect(local.getItem(key)).toBeNull();
  });

  test('computes frozen remaining time when paused and wall-clock time when running', () => {
    const base: StoredExamSession = {
      userAnswers: {},
      visitedIds: [],
      currentIndex: 0,
      timeLeft: 1200,
      endsAt: 100_000 + 600_000,
      isDisclaimerAccepted: true,
      isFinished: false,
      isReviewMode: false,
      isPaused: true,
      quizScore: { correct: 0, total: 0 },
    };
    expect(getRemainingSecondsFromSession(base, 200_000)).toBe(1200);
    expect(getRemainingSecondsFromSession({ ...base, isPaused: false }, 200_000)).toBe(500);
  });
});
