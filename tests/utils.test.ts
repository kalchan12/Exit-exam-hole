import { describe, expect, test } from 'bun:test';
import {
  extractChapterNum,
  formatDate,
  formatFileSize,
  normalizeVideoUrlOrThrow,
  shuffleArray,
} from '../src/lib/utils';

describe('shared formatting and collection utilities', () => {
  test('shuffleArray preserves elements without mutating input', () => {
    const original = [1, 2, 3, 4, 5];
    const shuffled = shuffleArray(original);
    expect(original).toEqual([1, 2, 3, 4, 5]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(original);
  });

  test('formatDate handles empty and invalid strings safely', () => {
    expect(formatDate(undefined)).toBe('');
    expect(formatDate('not-a-date')).toBe('');
    expect(formatDate('2026-12-01T00:00:00Z')).toContain('2026');
  });

  test('formatFileSize formats bytes, KB, and MB cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  test('extractChapterNum extracts numeric prefixes and falls back to 9999', () => {
    expect(extractChapterNum('Chapter 3: Trees')).toBe(3);
    expect(extractChapterNum('Introduction')).toBe(9999);
  });

  test('normalizeVideoUrlOrThrow validates YouTube URLs and rejects invalid ones', () => {
    expect(normalizeVideoUrlOrThrow('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(() => normalizeVideoUrlOrThrow('https://evil.example/video')).toThrow();
  });
});
