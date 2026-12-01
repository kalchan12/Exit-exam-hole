import { describe, expect, test } from 'bun:test';
import { parseQuestionsFromMarkdown, parseQuestionsFromJson } from '../src/lib/parsers';

describe('question parsers', () => {
  test('parses multi-line markdown questions and explanations', () => {
    const md = `### Topic: Algorithms
**Difficulty:** Hard
**Question:** Line one of stem
Line two of stem
A) O(1)
B) O(log n)
C) O(n)
D) O(n^2)
**Answer:** B
**Explanation:** Binary search halves the search space
on each step.
---`;

    const result = parseQuestionsFromMarkdown(md, 'General', 'GitHub');
    expect(result).toHaveLength(1);
    expect(result[0].topic).toBe('Algorithms');
    expect(result[0].difficulty).toBe('hard');
    expect(result[0].question).toContain('Line two of stem');
    expect(result[0].answer).toBe('O(log n)');
    expect(result[0].explanation).toContain('on each step.');
    expect(result[0].source).toBe('GitHub');
  });

  test('parseQuestionsFromJson rejects string options and normalizes difficulty', () => {
    const json = JSON.stringify([
      {
        id: 'q1',
        question: 'Valid?',
        options: ['Yes', 'No'],
        answer: 'Yes',
        difficulty: 'INVALID',
      },
      {
        id: 'q2',
        question: 'Bad string options',
        options: 'ABCD',
        answer: 'A',
      },
    ]);

    const result = parseQuestionsFromJson(json, 'CustomSource', 'OS');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('q1');
    expect(result[0].difficulty).toBe('medium');
    expect(result[0].source).toBe('CustomSource');
    expect(result[0].topic).toBe('OS');
  });
});
