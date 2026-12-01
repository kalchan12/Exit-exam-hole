import { describe, expect, test } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import { resolveConfinedPath } from '../src/lib/examImporter';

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
    }
  });

  test('resolveConfinedPath rejects directory traversal', () => {
    const archiveRoot = path.join(process.cwd(), 'Exit exam Questions');
    expect(() => resolveConfinedPath(archiveRoot, '../package.json')).toThrow();
  });
});
