import { describe, expect, test } from 'bun:test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { loadExamQuestions, resolveConfinedPath } from '../src/lib/examImporter';
import { DEPARTMENT_SOURCES, filterExamQuestions, type Question } from '../src/lib/dataLoader';
import { EXAM_DURATION_SECONDS, getExamDurationSeconds } from '../src/lib/constants/exam';

describe('static exam dataset and archive confinement', () => {
  test('public/data/questions.json has unique IDs and exact answer matches', () => {
    const raw = fs.readFileSync(
      path.join(process.cwd(), 'public', 'data', 'questions.json'),
      'utf8',
    );
    const questions = JSON.parse(raw) as Array<{
      id: string;
      options: string[];
      answer: string;
      topic: string;
      difficulty: string;
      source: string;
      major: string;
    }>;

    expect(questions.length).toBe(500);
    const ids = new Set<string>();
    for (const q of questions) {
      expect(q.id).toBeTruthy();
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.options.includes(q.answer)).toBe(true);
      expect(q.topic).toBeTruthy();
      expect(['easy', 'medium', 'hard']).toContain(q.difficulty);
      expect(q.source).toBeTruthy();
      expect(q.major).toBe('Computer Science and Engineering');
    }
  });

  test('DEPARTMENT_SOURCES keeps Computer Science and Computer Science and Engineering distinct', () => {
    const cs = DEPARTMENT_SOURCES['Computer Science'];
    const cse = DEPARTMENT_SOURCES['Computer Science and Engineering'];
    expect(cs).toBeDefined();
    expect(cse).toBeDefined();
    expect(cs).toContain('Computer Science 2015');
    expect(cse).toContain('Exit Exam 2015');
    expect(cs.some(src => cse.includes(src))).toBe(false);
  });

  test('getExamDurationSeconds uses 1 hour for exams and 60s/question for Daily Challenge', () => {
    expect(EXAM_DURATION_SECONDS).toBe(3600);
    expect(getExamDurationSeconds(100, 'Exit Exam 2017')).toBe(3600);
    expect(getExamDurationSeconds(50, 'all')).toBe(3600);
    expect(getExamDurationSeconds(5, 'Daily Challenge')).toBe(300);
  });

  test('resolveConfinedPath rejects directory traversal', () => {
    const archiveRoot = path.join(process.cwd(), 'Exit exam Questions');
    expect(() => resolveConfinedPath(archiveRoot, '../package.json')).toThrow();
  });

  test('loadExamQuestions loads curated CS archive and filters invalid/empty-answer items', () => {
    const archiveRoot = path.join(process.cwd(), 'Exit exam Questions');
    const csQuestions = loadExamQuestions(
      {
        department: 'Exit Exam 2015',
        year: '2015',
        filePath: path.join(archiveRoot, 'Exit Exam 2015', 'Exit Exam 2015.json'),
        questionCount: 99,
        fileName: 'Exit Exam 2015.json',
      },
      archiveRoot,
    );
    expect(csQuestions.length).toBe(99);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'exitprep-test-'));
    try {
      const rawFile = path.join(tmpDir, 'raw.json');
      fs.writeFileSync(
        rawFile,
        JSON.stringify({
          url: 'https://example.com',
          title: 'Raw Test',
          count: 2,
          questions: [
            {
              questionKey: 'k1',
              sourceId: 1,
              question: [{ type: 'text', text: 'Valid question?' }],
              options: [
                { key: 'a', blocks: [{ type: 'text', text: 'Alpha' }] },
                { key: 'b', blocks: [{ type: 'text', text: 'Beta' }] },
              ],
              correctAnswers: [2],
              explanation: 'Beta is right.',
              selectionMode: 'single',
              isValid: true,
            },
            {
              questionKey: 'k2',
              sourceId: 2,
              question: [{ type: 'text', text: 'Missing answer?' }],
              options: [
                { key: 'a', blocks: [{ type: 'text', text: 'One' }] },
                { key: 'b', blocks: [{ type: 'text', text: 'Two' }] },
              ],
              correctAnswers: [],
              explanation: '',
              selectionMode: 'single',
              isValid: true,
            },
          ],
        }),
      );

      const loaded = loadExamQuestions(
        {
          department: 'computer-science',
          year: '2025',
          filePath: rawFile,
          questionCount: 2,
          fileName: 'raw.json',
        },
        tmpDir,
      );
      expect(loaded).toHaveLength(1);
      expect(loaded[0].answer).toBe('Beta');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('filterExamQuestions excludes reference sources consistently', () => {
    const sample: Question[] = [
      {
        id: '1',
        question: 'Q1',
        options: ['A', 'B'],
        answer: 'A',
        explanation: '',
        topic: 'OS',
        difficulty: 'easy',
        source: 'Exit Exam 2018',
      },
      {
        id: '2',
        question: 'Q2',
        options: ['A', 'B'],
        answer: 'A',
        explanation: '',
        topic: 'OS',
        difficulty: 'easy',
        source: 'Resource',
      },
      {
        id: '3',
        question: 'Q3',
        options: ['A', 'B'],
        answer: 'A',
        explanation: '',
        topic: 'OS',
        difficulty: 'easy',
        source: 'GitHub',
      },
    ];

    const filtered = filterExamQuestions(sample);
    expect(filtered.map(q => q.id)).toEqual(['1']);
  });
});
